import collections
import functools
import heapq
import json
import math

import cv2
import numpy as np
import shapely
import shapely.affinity
import shapely.ops
from scipy.ndimage import gaussian_filter1d, grey_closing, grey_opening, maximum_filter1d, percentile_filter
from scipy.spatial import cKDTree

from land import CHUNK, DATA, HERE, PAD, heights, local

LINE = "Confederation Line"
WEST, EAST = -3110.0, 3760.0
FROM, TO = "Tunney's Pasture", "Tremblay"
NEAR = 30.0
STEEP = 0.05
LIFT = 0.3
HUMP = 31
ROOF = 3
HIGH = 1.2
RAISED = 2.0
STEP = 0.35
COVER = 0.9
BED = 4.5
RAMP = 70.0
EDGE = 1.44
LONG = 51.0
TITLES = {"UOTTAWA": "uOttawa", "PARLIAMENT / PARLEMENT": "Parliament", "TUNNEY'S PASTURE": "Tunney's Pasture"}


def read(p, which):
    out = []
    for x, y in p:
        a, b = int(x // CHUNK), int(y // CHUNK)
        out.append(heights(a, b)[which][int(y - b * CHUNK + PAD), int(x - a * CHUNK + PAD)])
    return np.array(out, float)


def floor(p):
    return read(p, 0)


def along(p):
    return np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]


def ways():
    out = []
    for e in json.loads((DATA / "rail.json").read_text())["elements"]:
        t = e.get("tags", {})
        if t.get("railway") == "light_rail" and LINE in t.get("name", "") and "geometry" in e:
            out.append(
                (
                    e["nodes"],
                    np.array(local([[g["lon"], g["lat"]] for g in e["geometry"]])),
                    ROOF
                    if t.get("tunnel") == "building_passage"
                    else 1
                    if t.get("bridge") not in (None, "no")
                    else 2
                    if t.get("tunnel") == "yes"
                    else 0,
                    500.0 if t.get("service") else 0.0,
                )
            )
    return out


def tracks():
    net = collections.defaultdict(list)
    spot = {}
    for k, (nodes, p, _, extra) in enumerate(W := ways()):
        spot.update(zip(nodes, p))
        long = along(p)[-1] + extra
        net[nodes[0]].append((nodes[-1], long, k, 1))
        net[nodes[-1]].append((nodes[0], long, k, -1))

    def route(start):
        cost = {start: 0.0}
        back = {}
        todo = [(0.0, start)]
        while todo:
            c, n = heapq.heappop(todo)
            if c > cost[n]:
                continue
            for m, l, k, way in net[n]:
                if c + l < cost.get(m, math.inf):
                    cost[m] = c + l
                    back[m] = (n, k, way)
                    heapq.heappush(todo, (c + l, m))
        return cost, back

    ends = lambda x: sorted(sorted(net, key=lambda n: abs(spot[n][0] - x))[:2], key=lambda n: spot[n][1])
    starts = ends(WEST)
    goals = sorted(net, key=lambda n: -spot[n][0])
    found = [route(n) for n in starts]
    first = goals[0]
    second = next(
        n for n in goals[1:] if len(net[n]) == 1 and n in found[0][0] and np.hypot(*(spot[n] - spot[first])) < 80
    )
    if found[0][0][first] + found[1][0][second] > found[0][0][second] + found[1][0][first]:
        first, second = second, first
    out = []
    for (cost, back), start, goal in zip(found, starts, (first, second)):
        steps = []
        n = goal
        while n != start:
            n, k, way = back[n]
            steps.append((k, way))
        p = []
        kind = []
        for k, way in reversed(steps):
            q = W[k][1][::way]
            p += list(q if not p else q[1:])
            kind += [W[k][2]] * (len(q) - bool(kind))
        p, kind = np.array(p), np.array(kind)
        last = int(np.argmax(p[:, 0] > EAST))
        out.append(profile(p[: last + 1], kind[: last + 1]))
    return [finish(out[0], out[1]), finish(out[1], out[0])]


def kinds(kind, far, s):
    return kind[np.clip(np.searchsorted(far, s), 0, len(kind) - 1)]


def profile(p, kind):
    far = along(p)
    s = np.linspace(0, far[-1], int(far[-1] / 2) + 1)
    q = np.c_[np.interp(s, far, p[:, 0]), np.interp(s, far, p[:, 1])]
    r = np.pad(q, ((12, 12), (0, 0)), "reflect", reflect_type="odd")
    q = gaussian_filter1d(r, 2.5, axis=0)[12:-12]
    k = kinds(kind, far, s)
    side = np.gradient(q, axis=0)
    side = np.c_[side[:, 1], -side[:, 0]] / np.hypot(*side.T)[:, None]
    ground = floor(q)
    dug = np.convolve(k == 2, np.ones(7), "same") > 0
    seen = ~dug & ~(np.convolve(k == ROOF, np.ones(5), "same") > 0)
    bed = np.median([read(q + side * o, 1) for o in (-1.0, 0.0, 1.0)], axis=0)
    fill = lambda v: np.interp(s, s[seen], v[seen])
    bed = grey_opening(percentile_filter(fill(bed), 25, 11), HUMP)
    soil = grey_opening(percentile_filter(fill(ground), 50, 7), HUMP)
    raised = grey_opening(((bed - soil > RAISED) | (k == 1) & (bed > soil)).astype(int), 9) > 0
    bed = np.where(raised, bed, soil)
    return q, s, k, bed, ground, seen, dug, raised


def finish(one, other):
    q, s, k, bed, ground, seen, dug, raised = one
    gap, at = cKDTree(other[0]).query(q)
    bed = np.where(gap < 16, np.minimum(bed, other[3][at]), bed)
    z = gaussian_filter1d(eased(bed, 2 * STEEP), 6)
    z += gaussian_filter1d(np.where(seen, bed - z, 0.0).clip(0, 1.0), 8) + LIFT
    z = level(q, s, z)
    side = np.gradient(q, axis=0)
    side = np.c_[side[:, 1], -side[:, 0]] / np.hypot(*side.T)[:, None]
    over = np.max([floor(q + side * o) for o in (-1.5, 0.0, 1.5)], axis=0) - z
    cover = grey_closing(((over > COVER) | (k == 2)).astype(int), 15) > 0
    cover = grey_opening(cover.astype(int), 5) > 0
    for step in (1, -1):
        for i in range(len(q))[::step]:
            if cover[max(0, min(len(q) - 1, i - step))] and -0.1 < over[i]:
                cover[i] = True
    cover |= k == 2
    far_in = maximum_filter1d(cover.astype(int), 13) > 0
    z += gaussian_filter1d(maximum_filter1d(np.where(far_in | raised, 0.0, (over + LIFT - 0.05).clip(0, 1.0)), 9), 4)
    k = np.where(cover, 2, np.where(k == 2, 0, k))
    dug = cover
    k = np.where(k == 2, 2, np.where((z - LIFT - ground > HIGH) & ~dug, 1, 0))
    k = np.where((k == 0) & (grey_opening((k != 1).astype(int), 5) == 0), 1, k)
    xy = shapely.LineString(q).simplify(0.05)
    keep = np.zeros(len(s), bool)
    keep[[int(np.hypot(*(q - c).T).argmin()) for c in shapely.get_coordinates(xy)]] = True
    keep[::10] = True
    keep[-1] = True
    keep |= maximum_filter1d(np.r_[False, k[1:] != k[:-1]].astype(int), 7) > 0
    return q[keep], z[keep], k[keep], ground[keep]


def snug(r, shape):
    g = shapely.Polygon(r)
    beside = [l for l in shape if l.distance(g) < 4]
    if len(beside) != 1:
        return r
    on, off = (np.array(p.coords[0]) for p in shapely.ops.nearest_points(beside[0], g))
    d = np.hypot(*(off - on))
    g = shapely.affinity.translate(g, *((off - on) / d * (EDGE - d)))
    l = beside[0]
    m = l.project(g.centroid)
    at = np.linspace(max(0, m - LONG), min(l.length, m + LONG), 35)
    c = np.array([l.interpolate(v).coords[0] for v in at])
    way = np.gradient(c, axis=0)
    way /= np.hypot(*way.T)[:, None]
    side = np.c_[way[:, 1], -way[:, 0]]
    side *= np.sign(side[17] @ (off - on))
    return np.array(
        g.union(shapely.Polygon(np.r_[c + side * EDGE, (c + side * (EDGE + 1.6))[::-1]]))
        .buffer(0.05, join_style="mitre")
        .simplify(0.1)
        .exterior.coords
    )


def level(q, s, z):
    line = shapely.LineString(q)
    z = z.copy()
    for r in platforms()[0]:
        g = shapely.Polygon(r)
        if not 0 < line.distance(g) < 4:
            continue
        m = [line.project(shapely.Point(c)) for c in r]
        a, b = min(m) - 3, max(m) + 3
        on = (s >= a) & (s <= b)
        flat = float(np.median(z[on]))
        off = np.clip(np.maximum(a - s, s - b), 0, None)
        for side in (s < a, s > b):
            if side.any():
                edge = np.flatnonzero(side)[-1 if s[side][0] < a else 0]
                z[side] += (flat - z[edge]) * np.clip(1 - off[side] / RAMP, 0, 1)
        z[on] = flat
    return z


def eased(z, rise):
    low, high = z.copy(), z.copy()
    for a in (range(1, len(z)), range(len(z) - 2, -1, -1)):
        for i in a:
            j = i - 1 if a.step > 0 else i + 1
            low[i] = min(low[i], low[j] + rise)
            high[i] = max(high[i], high[j] - rise)
    return (low + high) / 2


def platforms():
    d = json.loads((HERE / "rail/stations.json").read_text())["elements"]
    return [
        np.array(local([[g["lon"], g["lat"]] for g in e["geometry"]]))
        for e in d
        if e["type"] == "way" and e["tags"].get("railway") == "platform" and len(e["geometry"]) > 3
    ], [
        (e["id"], np.array(local([[g["lon"], g["lat"]] for g in e["geometry"]])))
        for e in d
        if e["type"] == "way" and e["tags"].get("building") == "train_station"
    ]


def build(z, table, on, clock, spot):
    routes = {r["route_id"] for r in table(z, "routes") if r["route_short_name"] == "1" and r["route_type"] == "0"}
    trips = {
        t["trip_id"]: t
        for t in table(z, "trips")
        if t["route_id"] in routes and any(t["service_id"] in s for s, _ in on)
    }
    calls = collections.defaultdict(list)
    for r in table(z, "stop_times"):
        if r["trip_id"] in trips:
            calls[r["trip_id"]].append((int(r["stop_sequence"]), clock(r["departure_time"]), r["stop_id"]))
    south, north = tracks()
    lines = [south, tuple(a[::-1] for a in north)]
    shape = [shapely.LineString(l[0]) for l in lines]
    [along(l[0]) for l in lines]
    plates, halls = platforms()
    plates = [r for r in plates if not any(l.intersects(shapely.Polygon(r)) for l in shape)]
    plates = [snug(r, shape) for r in plates]
    names = {}
    halts = {}
    runs = {}
    out = []
    seen = {}
    marks = {}
    for id_, rows in calls.items():
        rows = [(t, s) for _, t, s in sorted(rows)]
        here = [
            (t, s, [g.project(shapely.Point(spot[s][1])) for g in shape])
            for t, s in rows
            if min(g.distance(shapely.Point(spot[s][1])) for g in shape) < NEAR
        ]
        if len(here) < 2:
            continue
        way = 0 if here[-1][2][0] > here[0][2][0] else 1
        at = [halts.setdefault(s, len(halts)) for _, s, _ in here]
        seen.update({s: spot[s] for _, s, _ in here})
        d = []
        for _, s, m in here:
            mid = min(
                (g.centroid for g in map(shapely.Polygon, plates)), key=lambda c: c.distance(shapely.Point(spot[s][1]))
            )
            d.append(round(10 * (shape[way].project(mid) if mid.distance(shapely.Point(spot[s][1])) < 70 else m[way])))
        marks.update({s: (v / 10, way) for (_, s, _), v in zip(here, d)})
        run = runs.setdefault(
            (
                way,
                0,
                names.setdefault(trips[id_]["trip_headsign"], len(names)),
                *[v for pair in zip(at, np.diff(d, prepend=0).tolist()) for v in pair],
            ),
            len(runs),
        )
        go = [t for t, _, _ in here]
        for s, shift in on:
            if trips[id_]["service_id"] in s and go[-1] + shift >= 0 and go[0] + shift <= 86400:
                out.append([run, 0, int(id_) if id_.isdigit() else len(out), go[0] + shift, *np.diff(go).tolist()])
    solid = [shapely.Polygon(r) for r in plates]

    def edge_of(stop):
        m, way = marks[stop]
        c, ahead = (np.array(shape[way].interpolate(v).coords[0]) for v in (m, m + 2))
        on = (ahead - c) / np.hypot(*(ahead - c))
        g = min(solid, key=lambda q: q.distance(shapely.Point(c)))
        near = np.array(shapely.ops.nearest_points(shapely.Point(c), g)[1].coords[0]) - c
        return round(float(near @ np.array([on[1], -on[0]])), 2) if np.hypot(*near) < 9 else 0.0

    title = lambda n: TITLES.get(n := n.split(" O-TRAIN")[0].strip(), n.title())
    out.sort(key=lambda r: r[3])
    deci = lambda p: np.diff(np.round(p * 10).astype(int), axis=0, prepend=0 * p[:1].astype(int)).ravel().tolist()
    edge = lambda f: np.flatnonzero(np.diff(np.r_[False, f, False])).tolist()
    stations = []
    for name in dict.fromkeys(title(v[0]) for v in seen.values()):
        mine = [v[1] for v in seen.values() if title(v[0]) == name]
        c = np.mean(mine, 0)
        rings = [
            r
            for r in plates
            if np.hypot(*(r.mean(0) - c)) < 75
            and min(shapely.LineString(l[0]).distance(shapely.Polygon(r)) for l in lines) < 4
        ]
        int(np.hypot(*(south[0] - c).T).argmin())
        stations.append(
            {
                "name": name,
                "at": [round(float(v), 1) for v in c],
                "under": all(
                    south[2][int(np.hypot(*(south[0] - c - o * np.array([0.8, 0.6])).T).argmin())] == 2
                    for o in (-60, 0, 60)
                ),
                "platforms": [
                    {
                        "at": deci(r),
                        "z": round(float(south[1][int(np.hypot(*(south[0] - r.mean(0)).T).argmin())]) + STEP, 2),
                    }
                    for r in rings
                ],
                "own": [i for i, r in halls if np.hypot(*(r.mean(0) - c)) < 90],
            }
        )
    return {
        "routes": ["1"],
        "signs": list(names),
        "stops": [
            [round(float(spot[i][1][0]), 1), round(float(spot[i][1][1]), 1), title(spot[i][0]), spot[i][2]]
            for i in halts
        ],
        "paths": [
            {
                "at": deci(p),
                "z": np.diff(np.round(h * 100).astype(int), prepend=0).tolist(),
                "low": np.diff(np.round(g * 10).astype(int), prepend=0).tolist(),
                "up": edge(k == 1),
                "under": edge(k == 2),
            }
            for p, h, k, g in lines
        ],
        "runs": [list(r) for r in runs],
        "trips": out,
        "edges": [edge_of(i) for i in halts],
        "stations": stations,
    }


@functools.lru_cache(1)
def beds():
    return shapely.STRtree([shapely.LineString(p).buffer(BED) for _, p, k, _ in ways() if k != 2])


@functools.lru_cache(1)
def kept():
    return shapely.STRtree([*beds().geometries, *(shapely.Polygon(r).buffer(1.0) for r in platforms()[0])])


def drawn(tree, x0, y0, n):
    mask = np.zeros((n, n), np.uint8)
    for k in tree.query(shapely.box(x0, y0, x0 + n, y0 + n), predicate="intersects"):
        cv2.fillPoly(
            mask,
            [np.round((np.asarray(tree.geometries[k].exterior.coords) - [x0, y0]) * 16).astype(np.int32)],
            1,
            shift=4,
        )
    return mask > 0


def bed(x0, y0, n):
    return drawn(beds(), x0, y0, n)


def clear(x0, y0, n):
    return drawn(kept(), x0, y0, n)
