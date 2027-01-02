import functools
import json
import os

import numpy as np
import shapely
import shapely.ops
from scipy.ndimage import distance_transform_edt, gaussian_filter, median_filter, percentile_filter
from scipy.signal import find_peaks
from scipy.spatial import cKDTree

import land
from home import HERE
from land import CHUNK, PAD, heights, local, rings
from shapes import fill

KINDS = (
    "motorway",
    "trunk",
    "primary",
    "secondary",
    "tertiary",
    "residential",
    "unclassified",
    "motorway_link",
    "trunk_link",
    "primary_link",
    "secondary_link",
    "tertiary_link",
    "pedestrian",
    "cycleway",
    "footway",
    "path",
)
CARS = 12
LANES = {"motorway": 3, "trunk": 3, "primary": 3, "secondary": 3, "tertiary": 2, "residential": 2, "unclassified": 2}
BRANCH = 20.0


@functools.lru_cache(1)
def world():
    """The map with every road for cars. The list of the city was fetched without ramps and is older than the map file, and a bridge that is on no list gets no deck."""
    P, T, L, Lt, W, Wt = land.world()
    given = [
        (x["tags"], shapely.LineString(np.array(local([[g["lon"], g["lat"]] for g in x["geometry"]]))))
        for x in json.loads((HERE / "cache/osm_inner.json").read_bytes())["elements"]
        if x["type"] == "way" and len(x.get("geometry", [])) > 1 and "highway" in x.get("tags", {})
    ]
    L = [*L, *missed(L, Lt, given), *walked(L, Lt, given, P, T)]
    return P, T, L, shapely.STRtree([l for l, _ in L]), W, Wt


def missed(L, Lt, given):
    """Roads for cars of the map file that the list lacks. A long bridge of a service road counts as a small street."""
    out = []
    for t, l in given:
        if t["highway"] == "service" and t.get("bridge") not in (None, "no") and l.length > BRANCH:
            t = {**t, "highway": "unclassified"}
        if t["highway"] not in KINDS[:CARS] or t.get("tunnel") not in (None, "no"):
            continue
        near = [
            L[k][0].buffer(1.0)
            for k in Lt.query(l, predicate="dwithin", distance=1.0)
            if L[k][1]["highway"] in KINDS[:CARS]
        ]
        if l.intersection(shapely.union_all(near)).length < 0.5 * l.length:
            out.append((l, t))
    return out


FOOT = ("footway", "path", "pedestrian", "cycleway")
MODELS = ("Pìdàban Footbridge",)


def number(v, other):
    try:
        return float(str(v).split()[0])
    except (ValueError, IndexError):
        return other


def afoot(t, l, houses):
    """Whether a way is a bridge for people that stands on its own. A link between houses belongs to the houses, a boardwalk lies on the ground, a plank of a metre or less is the top of a lock gate, and a bridge with a model of its own has its deck from there."""
    if (
        t["highway"] not in FOOT
        or t.get("bridge") in (None, "no", "boardwalk")
        or t.get("tunnel") not in (None, "no")
        or t.get("indoor") == "yes"
        or t.get("access") == "no"
        or t.get("name") in MODELS
    ):
        return False
    return (
        l.length > 5
        and number(t.get("width"), 3.0) > 1
        and l.intersection(houses).length < 0.2 * l.length
        and not any(houses.distance(shapely.Point(l.coords[e])) < 1.5 for e in (0, -1))
    )


def walked(L, Lt, given, P, T):
    """The bridges for people of the map file that the list lacks, each with its width, and the paths that lead on from them."""
    feet = [(l, t) for t, l in given if t["highway"] in FOOT]
    ends = cKDTree([l.coords[e][:2] for l, _ in feet for e in (0, -1)])
    out = {}
    for k, (l, t) in enumerate(feet):
        if t.get("bridge") in (None, "no") or not afoot(
            t, l, shapely.union_all([P[h][1] for h in T.query(l.buffer(3.0), predicate="intersects")])
        ):
            continue
        if (
            l.intersection(
                shapely.union_all([L[o][0].buffer(1.0) for o in Lt.query(l, predicate="dwithin", distance=1.0)])
            ).length
            > 0.5 * l.length
        ):
            continue
        out[k] = (l, {**t, "feet": min(8.0, max(2.4, number(t.get("width"), 3.0)))})
        for o in {o // 2 for e in (0, -1) for o in ends.query_ball_point(l.coords[e][:2], 0.4)} - {k}:
            out.setdefault(o, feet[o])
    return list(out.values())


def sample(pts):
    pts = np.asarray(pts, float)
    g, s = np.zeros(len(pts)), np.zeros(len(pts))
    a = np.floor(pts / CHUNK).astype(int)
    for q in np.unique(a, axis=0):
        k = (a == q).all(1)
        G, S = heights(*map(int, q))
        u = (pts[k] - q * CHUNK + PAD).astype(int)
        g[k], s[k] = G[u[:, 1], u[:, 0]], S[u[:, 1], u[:, 0]]
    return g, s


def wide(t):
    h = t["highway"]
    if KINDS.index(h) >= CARS:
        return t.get("feet", 4.5), 0
    n = float(t["lanes"]) if str(t.get("lanes", "")).replace(".", "", 1).isdigit() else 1 if "link" in h else LANES[h]
    return round(n * 3.6 + (4.4 if h in ("motorway", "trunk") else 3.4 if "link" not in h else 2.6), 1), n


def longer(l):
    c = np.array(l.coords)
    out = []
    for end, to in ((c[0], c[0] - c[1]), (c[-1], c[-1] - c[-2])):
        to = to / (np.hypot(*to) or 1)
        far = np.arange(0, 31, 2.0)
        p = end + to * far[:, None]
        g, s = sample(p)
        low = np.flatnonzero(s - g < 0.45)
        out.append(tuple(end + to * (far[low[0]] if len(low) else 0)))
    return shapely.remove_repeated_points(shapely.LineString([out[0], *map(tuple, c), out[1]]), 0.05)


def axis(q):
    c = np.array(q.minimum_rotated_rectangle.exterior.coords)[:4]
    e = [np.hypot(*(c[(k + 1) % 4] - c[k])) for k in range(4)]
    k = int(np.argmax(e))
    return c[k], (c[(k + 1) % 4] - c[k]) / e[k], e[k]


def aboard(s, g, least=0.3):
    """The laser on the deck only, where the mapped line runs beside the middle of the real bridge and a part of its strip falls on the road below; nothing where the deck is not there."""
    on = s - g > SOLID
    return s[on] if on.mean() >= least else s[:0]


def leafy(near, most=2.0):
    """Whether the laser met trees and no deck: the heights of a deck lie close together, those of a crown do not. Such a bridge was gone or not built yet on the day of the flight."""
    k = [np.subtract(*np.percentile(a, (75, 25))) for a in near if len(a)]
    return bool(len(k)) and float(np.median(k)) > most


def spine(q, p, s, step=5.0, reach=6.0, g=None):
    o, u, long = axis(q)
    thin = q.area / long < 6
    if long < (25 if g is None or not thin else 8) or long * long / q.area < 3:
        return None
    d = (p - o) @ u
    mid = np.arange(step / 2, long, step)
    near = [
        k if g is None else k[np.isin(s[k], aboard(s[k], g[k]))]
        for m in mid
        for k in [np.flatnonzero(abs(d - m) < reach)]
    ]
    lo, hi = (
        np.array([np.percentile(s[k], c) if len(k) > 12 else np.nan for k in near])
        for c in (8 if g is None else 50, 97)
    )
    ok = ~np.isnan(lo)
    if g is not None and (leafy([s[k] for k in near], 0.8 if thin else 2.0) or thin and ok.mean() < 0.5):
        off = 6.0 if thin else 20.0
        a, b = sample([o - u * off, o + u * (long + off)])[0]
        lo = a + (b - a) * (mid + off) / (long + 2 * off)
        return o, u, mid, lo, lo
    if ok.sum() < 4:
        return None
    grade = 0.09 if q.area / long > 8 else 0.05
    ends = [o + u * t for t in (-3.0, long + 3.0)]
    eg, es = sample(ends)
    lo, hi = np.interp(mid, mid[ok], lo[ok]), np.interp(mid, mid[ok], hi[ok])
    lo = percentile_filter(lo, 50, size=3)
    lo = (lo[None] + grade * abs(mid[:, None] - mid[None])).min(1)
    for t, z0, z1 in zip((-3.0, long + 3.0), eg, es):
        if z1 - z0 < 0.8 and lo.min() - z0 < 2:
            lo = np.minimum(lo, np.maximum(z0 + 0.1, lo.min()) + grade * abs(mid - t))
    return o, u, mid, gaussian_filter(lo, 1.0), hi


def crown(q, loose=False):
    x1, y1, x2, y2 = q.bounds
    x0, y0 = np.floor(x1) - 6, np.floor(y1) - 6
    n, m = int(x2 - x0) + 8, int(y2 - y0) + 8
    yy, xx = np.mgrid[0:m, 0:n]
    p = np.c_[xx.ravel() + x0 + 0.5, yy.ravel() + y0 + 0.5]
    g, s = (a.reshape(m, n) for a in sample(p))
    core = q.buffer(-0.8)
    core = core if core.area > 8 else q
    ok = shapely.contains_xy(core, p[:, 0], p[:, 1]).reshape(m, n)
    if not ok.any():
        return None
    line = spine(q, p[ok.ravel()], s[ok], g=g[ok] if loose else None)
    if line:
        road = np.interp((p - line[0]) @ line[1], line[2], line[3]).reshape(m, n)
        s = road if loose else np.where(s > road + 0.6, road, s)
    near = distance_transform_edt(~ok, return_indices=True)[1]
    z = percentile_filter(s[tuple(near)], 25, size=7)
    w = gaussian_filter(ok.astype(float), 2.0)
    z = np.where(w > 0.02, gaussian_filter(np.where(ok, z, 0), 2.0) / np.maximum(w, 1e-6), z[tuple(near)])
    return x0, y0, z, g, ok


STEEL = ("Alexandra", "Chef-William", "Chief William", "Minto")


def truss(q):
    x1, y1, x2, y2 = q.bounds
    yy, xx = np.mgrid[y1 + 0.5 : y2, x1 + 0.5 : x2]
    p = np.c_[xx.ravel(), yy.ravel()]
    p = p[shapely.contains_xy(q.buffer(-0.4), p[:, 0], p[:, 1])]
    g, s = sample(p)
    line = spine(q, p, s)
    if not line:
        return []
    o, u, mid, lo, hi = line
    v = np.array([-u[1], u[0]])
    d, w = (p - o) @ u, (p - o) @ v
    high = s > np.interp(d, mid, lo) + 4
    if high.mean() < 0.12:
        return []
    a, b = np.percentile(w[high], [4, 96])
    at = np.arange(mid[0], mid[-1], 9.0)
    top = np.array(
        [
            np.percentile(s[(abs(d - m) < 5) & (w > a - 1) & (w < b + 1)], 96)
            if ((abs(d - m) < 5) & (w > a - 1) & (w < b + 1)).sum() > 8
            else 0
            for m in at
        ]
    )
    base = np.interp(at, mid, lo)
    return [
        [*np.round([*(o + u * m + v * a), *(o + u * m + v * b), z0, max(z1, z0)], 2).tolist()]
        for m, z0, z1 in zip(at, base, top)
    ]


def supports(s, tall, slim=11.0):
    up = np.flatnonzero(tall > 3.5)
    if len(up) < 3:
        return []
    a, b = int(up[0]), int(up[-1])
    usual = float(np.median(tall[up]))
    tower = [a + int(k) for k in find_peaks(tall[a : b + 1], height=usual * 1.35, distance=5)[0]]
    stand = sorted({a, b, *tower, *(k for k in range(a, b + 1) if tall[k] <= 3.5)})
    out = [stand[0]]
    for k in stand[1:]:
        if s[k] - s[out[-1]] > 12:
            out.append(k)
    at = []
    for p, q in zip(out, out[1:]):
        at += [
            float(v)
            for v in np.linspace(
                s[p], s[q], 1 + (1 if p in tower and q in tower else int(np.ceil((s[q] - s[p]) / (slim * usual))))
            )
        ]
    return sorted(set(at))


def footed(frames):
    if len(frames) < 3:
        return [], None
    f = np.array(frames)
    mid = (f[:, :2] + f[:, 2:4]) / 2
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(mid, axis=0).T))]
    at = supports(s, f[:, 5] - f[:, 4])
    if not at:
        return [], None
    e = np.gradient(mid, axis=0)
    e /= np.hypot(*e.T)[:, None]
    k = [int(np.argmin(abs(s - v))) for v in at]
    wide = np.hypot(*(f[0, :2] - f[0, 2:4]))
    return [(mid[i], e[i], wide + 3.0) for i in k], shapely.LineString(mid[k[0] : k[-1] + 1]).buffer(wide / 2 + 4)


def high(g, p):
    p = np.asarray(p, float).reshape(-1, 2)
    z = np.asarray(g["z"], float).reshape(-1, g["n"])
    u, v = np.maximum(0, (p[:, 0] - g["x"] - 0.5) / 2), np.maximum(0, (p[:, 1] - g["y"] - 0.5) / 2)
    a, b = np.minimum(z.shape[1] - 2, u.astype(int)), np.minimum(z.shape[0] - 2, v.astype(int))
    s, t = np.minimum(1, u - a), np.minimum(1, v - b)
    return (z[b, a] * (1 - s) + z[b, a + 1] * s) * (1 - t) + (z[b + 1, a] * (1 - s) + z[b + 1, a + 1] * s) * t


def at(c, p):
    x0, y0, z = c[:3]
    p = np.asarray(p)
    return z[
        np.clip((p[:, 1] - y0).astype(int), 0, z.shape[0] - 1), np.clip((p[:, 0] - x0).astype(int), 0, z.shape[1] - 1)
    ]


FAR, FLUSH, SOLID, EASE, GRADE, LONG, LAP, JOINT, LEVEL, BANK = 3200, 0.12, 2.2, 8.0, 0.06, 320, 12, 0.4, 0.3, 8.0
bridge = lambda t: t.get("bridge") not in (None, "no") and t["highway"] in KINDS


def under(l, t):
    return t.get("bridge") in (None, "no") and t["highway"] in KINDS


@functools.lru_cache(1)
def footprints():
    L = world()[2]
    reach = lambda g: abs(g.centroid.x) < FAR and abs(g.centroid.y) < FAR
    shapes = []
    for e in json.loads((HERE / "cache/ov_infrastructure.geojson").read_text())["features"]:
        if e["geometry"]["type"] in ("Polygon", "MultiPolygon") and str(e["properties"].get("subtype")) == "bridge":
            for r in rings(e["geometry"]):
                q = shapely.Polygon(local(r[0]), [local(h) for h in r[1:]]).buffer(0)
                if q.geom_type == "Polygon" and q.area > 12 and reach(q):
                    shapes.append((q, (e["properties"].get("names") or {}).get("primary") or ""))
    T1 = shapely.STRtree([q for q, _ in shapes])
    items = list(shapes)
    for l, t in L:
        if not bridge(t) or l.length <= 5 or not reach(l):
            continue
        have = [shapes[k][0].buffer(0.5) for k in T1.query(l, predicate="intersects")]
        rest = l.difference(shapely.unary_union(have)) if have else l
        items += [
            (longer(p).buffer(wide(t)[0] / 2, cap_style="flat"), t.get("name", ""))
            for p in getattr(rest, "geoms", [rest])
            if p.geom_type == "LineString" and p.length > 5
        ]
    items += [(q, "") for q, _, _ in approaches() if reach(q)]
    return items, shapely.STRtree([q for q, _ in items])


def feet():
    items, T = footprints()
    return None, [q for q, _ in items], T


@functools.lru_cache(1)
def knots():
    ends = [(k, e) for k, (l, t) in enumerate(world()[2]) if t["highway"] in KINDS for e in (0, -1)]
    return ends, cKDTree([world()[2][k][0].coords[e][:2] for k, e in ends])


def meeting(p):
    ends, T = knots()
    return [ends[k] for k in T.query_ball_point(p[:2], JOINT)]


def onward(k, e, reach):
    L = world()[2]
    c = np.array(L[k][0].coords)
    c = c if e else c[::-1]
    pts = [c]
    long = 0
    seen = {k}
    cars = KINDS.index(L[k][1]["highway"]) < CARS
    while long < reach:
        head = pts[-1][-1] - pts[-1][-2]
        best = (0.5,)
        for o, f in meeting(pts[-1][-1]):
            if o in seen or cars and KINDS.index(L[o][1]["highway"]) >= CARS:
                continue
            q = np.array(L[o][0].coords)
            q = q if f == 0 else q[::-1]
            turn = float(head @ (q[1] - q[0])) / (np.hypot(*head) * np.hypot(*(q[1] - q[0])) + 1e-9)
            if turn > best[0]:
                best = (turn, o, q)
        if len(best) < 2:
            break
        seen.add(best[1])
        pts.append(best[2])
        long += np.hypot(*np.diff(best[2], axis=0).T).sum()
    return shapely.LineString(np.vstack([pts[0], *(p[1:] for p in pts[1:])]))


def across(p, half, step=1.0):
    e = np.gradient(p, axis=0) if len(p) > 1 else np.array([[1.0, 0.0]])
    e /= np.hypot(*e.T)[:, None] + 1e-9
    off = np.linspace(-half, half, max(3, int(2 * half / step) + 1))
    return p[:, None] + np.c_[-e[:, 1], e[:, 0]][:, None] * off[:, None], e


def rising(p, half):
    a, way = across(p, max(0.5, half - 0.8))
    g, s = (v.reshape(a.shape[:2]) for v in sample(a.reshape(-1, 2)))
    return median_filter(np.percentile(s - g, 30, axis=1), 3, mode="nearest"), way


def landing(rise):
    flush = np.flatnonzero(rise < FLUSH)
    return int(flush[0]) if len(flush) else None


def settled(p, half):
    import soil

    a, _ = across(p, max(0.5, half - 0.8))
    s = sample(a.reshape(-1, 2))[1].reshape(a.shape[:2])
    g = soil.standing(a.reshape(-1, 2)).reshape(a.shape[:2])
    low = np.flatnonzero(
        median_filter(np.percentile(s, 30, axis=1), 3, mode="nearest") - np.percentile(g, 15, axis=1) < LEVEL
    )
    return int(low[0]) if len(low) else None


def ahead(l, e, other, f):
    a = np.array(l.coords)
    a = a if e else a[::-1]
    b = np.array(other.coords)
    b = b[::-1] if f else b
    return float((a[-1] - a[-2]) @ (b[1] - b[0])) > 0


def outer(k, e):
    L = world()[2]
    return not any(o != k and bridge(L[o][1]) and ahead(L[k][0], e, L[o][0], f) for o, f in meeting(L[k][0].coords[e]))


def sides(q, p, way, half, most=6.0):
    out = [half, half]
    for c in p:
        for k, s in enumerate((1, -1)):
            ray = shapely.LineString([c, c + np.array([-way[1], way[0]]) * s * (half + most)]).intersection(q)
            out[k] = max(
                out[k], *(g.length for g in getattr(ray, "geoms", [ray]) if g.distance(shapely.Point(c)) < 0.1), 0
            )
    return out


def closed(q, least=40.0):
    return shapely.Polygon(q.exterior, [h for h in q.interiors if shapely.Polygon(h).area > least])


def strip(m):
    l = shapely.LineString(m["line"])
    return shapely.unary_union(
        [
            l.buffer(m["half"], cap_style="flat"),
            l.buffer(m["sides"][0], single_sided=True),
            l.buffer(-m["sides"][1], single_sided=True),
        ]
    )


@functools.lru_cache(1)
def approaches():
    L = world()[2]
    out = []
    for k, (l, t) in enumerate(L):
        if not bridge(t) or l.length <= 5 or max(abs(l.centroid.x), abs(l.centroid.y)) > FAR:
            continue
        for e in (0, -1):
            if not outer(k, e):
                continue
            line = onward(k, e, LONG)
            d = np.arange(l.length, min(line.length, l.length + LONG), 2.0)
            if len(d) < 8:
                continue
            p = shapely.get_coordinates(shapely.line_interpolate_point(line, d))
            half = wide(t)[0] / 2
            end = landing(rising(p, half)[0])
            if end is not None and d[end] - d[0] > 30:
                out.append(
                    (
                        shapely.ops.substring(line, max(0, l.length - LAP), d[end]).buffer(half, cap_style="flat"),
                        shapely.ops.substring(line, l.length, d[end]),
                        t,
                    )
                )
    return out


@functools.lru_cache(1)
def carried():
    return shapely.union_all([l.buffer(1.0) for _, l, _ in approaches()])


def straight(line, least):
    """A line that goes straight on until it is long enough, where the map ends the path at the bridge."""
    c = np.array(line.coords)[:, :2]
    u = (c[-1] - c[-2]) / np.hypot(*(c[-1] - c[-2]))
    more = least - line.length
    return line if more <= 0 else shapely.LineString([*c, c[-1] + u * more])


def level_with(g, z, most=0.6):
    """How far on the ground is as high as the deck again, behind the trench of a building site; nothing if it never is."""
    hit = np.flatnonzero(np.asarray(g) > z - most)
    return int(hit[0]) if len(hit) else None


LAND, PULL = 12, 3.0


def crossed(p, k, near=1.5, most=PULL):
    """Whether another way runs past the end of this one, near enough below to come down to it."""
    import soil

    L, Lt = world()[2:4]
    p = np.array([p[:2]])
    if sample(p)[1][0] - soil.standing(p)[0] > most:
        return False
    return any(
        o != k and not bridge(L[o][1]) for o in Lt.query(shapely.Point(p[0]), predicate="dwithin", distance=near)
    )


def mouths(q, reach=60, top=None, trench=26):
    L, Lt = world()[2:4]
    out = []
    shapely.prepare(q)
    for k in Lt.query(q, predicate="intersects"):
        l, t = L[k]
        if not bridge(t):
            continue
        for e in (0, -1):
            if any(
                o != k and bridge(L[o][1]) and L[o][0].intersects(q) and ahead(l, e, L[o][0], f)
                for o, f in meeting(l.coords[e])
            ):
                continue
            line = onward(k, e, reach + 10 + LONG)
            line = straight(line, l.length + trench) if top is not None and "feet" in t else line
            d = np.arange(0, line.length, 1.0)
            p = shapely.get_coordinates(shapely.line_interpolate_point(line, d))
            on = shapely.contains_xy(q, *p.T)
            if len(p) < 8 or not on.any():
                continue
            last = int(np.flatnonzero(on & (d <= max(l.length, d[on][0] + 1)))[-1])
            while last + 1 < len(on) and on[last + 1]:
                last += 1
            if last + 4 >= len(p):
                if not crossed(p[-1], k):
                    continue
                line = straight(line, last + LAND)
                p = shapely.get_coordinates(shapely.line_interpolate_point(line, np.arange(0, line.length, 1.0)))
            half = wide(t)[0] / 2
            rise, way = rising(p[last : last + reach + 2], half)
            run = settled(p[last : last + reach + 2], half)
            run = (landing(rise) or 0) if run is None else run
            if top is not None:
                import soil

                a, _ = across(p[last : last + trench], max(0.5, half - 0.8))
                there = level_with(
                    np.median(soil.standing(a.reshape(-1, 2)).reshape(a.shape[:2]), 1),
                    float(at(top, p[max(0, last - 4)][None])[0]),
                )
                run = run if there is None else there
            end = min(run + 1, len(way) - 1)
            if any(np.hypot(*(p[last + end] - m["at"])) < 3 and m["kind"] == t["highway"] for m in out):
                continue
            first = last - 1 if top is None else min(last - 1, int(l.length))
            out.append(
                {
                    "on": (shapely.LineString(p[first : last + end + 1]), t),
                    "line": p[max(0, last - LAP) : last + end + 1],
                    "at": p[last + end],
                    "way": way[end],
                    "half": half,
                    "sides": sides(q, p[[max(0, last - k) for k in (2, 5, 8)]], way[0], half),
                    "kind": t["highway"],
                    "name": t.get("name", ""),
                }
            )
    return out


def pinned(c, q, ends, most=PULL):
    import soil

    x0, y0, z, g, ok = c
    pins = []
    for m in ends:
        p = across(np.array([m["at"] - m["way"] * 0.5, m["at"] + m["way"] * 0.5]), max(0.5, m["half"] - 0.5))[0].mean(0)
        h = soil.standing(p + m["way"] * 1.2)
        pins += [(*a, b, None) for a, b in zip(p, h)]
    for r in (q.exterior, *q.interiors):
        b = np.array(shapely.segmentize(r, 2.0).coords)[:-1]
        e = np.roll(b, -1, 0) - np.roll(b, 1, 0)
        n = np.c_[e[:, 1], -e[:, 0]] / np.maximum(np.hypot(*e.T), 1e-6)[:, None]
        n = n if shapely.LinearRing(b).is_ccw else -n
        n = n if r is q.exterior else -n
        h = soil.standing(b + n * 1.2)
        near = abs(h - at(c, b)) < 0.6
        pins += [(*a, v, None) for a, v in zip(b[near], h[near])]
    if not pins:
        return c
    pins = np.array([[x, y, h] for x, y, h, _ in pins])
    miss = np.clip(pins[:, 2] - at(c, pins[:, :2]), -most, most)
    far = np.maximum(EASE, abs(miss) / GRADE)
    yy, xx = np.nonzero(np.ones_like(z, bool))
    p = np.c_[xx + x0 + 0.5, yy + y0 + 0.5]
    d, k = cKDTree(pins[:, :2]).query(p, k=min(12, len(pins)), distance_upper_bound=50.0)
    d, k = d.reshape(len(p), -1), k.reshape(len(p), -1)
    gone = k >= len(pins)
    k = np.where(gone, 0, k)
    w = np.where(gone, 0, 1 / (d + 0.4) ** 2)
    ease = np.where(gone, 0, np.clip(1 - d / far[k], 0, 1))
    ease = ease * ease * (3 - 2 * ease)
    move = (w * miss[k]).sum(1) / np.maximum(w.sum(1), 1e-9) * ease.max(1)
    return x0, y0, z + move.reshape(z.shape), g, ok


def mouth(a, b, ends, kinds, more, deep=6.0):
    m = (a + b) / 2
    u = (b - a) / np.maximum(np.hypot(*(b - a).T), 1e-9)[:, None]
    out = np.zeros(len(a), bool)
    for x, y, ex, ey, half, kind in ends:
        if KINDS.index(kind) in kinds:
            o = m - [x, y]
            far = abs(o @ [ex, ey])
            out |= (abs(o @ [-ey, ex]) < half + more) & ((far < 1.6) | (far < deep) & (abs(u @ [ex, ey]) < 0.75))
    return out


def rims(q, v, ends):
    r = [shapely.get_coordinates(shapely.segmentize(l, 1.0)) for l in (q.exterior, *q.interiors)]
    a, b = (np.concatenate([c[k : len(c) - 1 + k] for c in r]) for k in (0, 1))
    keep = ~mouth(a, b, ends, range(CARS), 6.5)
    return (
        np.minimum(99.0, shapely.distance(shapely.multilinestrings(np.stack([a, b], 1)[keep]), shapely.points(v)))
        if keep.any()
        else np.full(len(v), 99.0)
    )


def aprons(d, ground, long=1.6, sunk=0.04, most=0.6):
    out = []
    q = shapely.Polygon([p[:2] for p in d["rings"][0]], [[p[:2] for p in r] for r in d["rings"][1:]])
    for k, ring in enumerate(d["rings"]):
        r = np.array(ring)[:, :3]
        n = np.maximum(1, np.ceil(np.hypot(*np.diff(r[:, :2], axis=0).T))).astype(int)
        r = np.vstack([*(p + (e - p) * (np.arange(m) / m)[:, None] for p, e, m in zip(r[:-1], r[1:], n)), r[-1:]])
        a, b = r[:-1], r[1:]
        on = mouth(a[:, :2], b[:, :2], d["ends"], range(CARS), 6.5) | mouth(
            a[:, :2], b[:, :2], d["ends"], range(CARS, len(KINDS)), 1.0
        )
        if not on.any():
            continue
        foot = outside(r[:, :2], k, long)
        z = ground(foot)
        step = abs(r[:, 2] - z)
        on &= (step[:-1] < most) & (step[1:] < most)
        rim = rims(q, r[:, :2], d["ends"])
        row = np.c_[r, rim, foot, z - sunk]
        out += [np.round([*row[u], *row[u + 1]], 2).tolist() for u in np.flatnonzero(on)]
    return out


def carriage(q, ways, ends):
    room = q.buffer(0.5)
    every = [*((l, t, 6.0) for l, t in ways), *((*m["on"], 1.0) for m in ends)]
    return [
        (s, t)
        for l, t, least in every
        for part in [l.intersection(room)]
        for s in getattr(part, "geoms", [part])
        if s.geom_type == "LineString" and s.length > least
    ]


def decks(only=None, turn=0, of=1, loose=False):
    P, T, L, Lt, W, Wt = world()
    wet = shapely.STRtree(W)
    items, _ = footprints()
    ways = [(l, t) for l, t in L if bridge(t) and l.length > 5] + [(l, t) for _, l, t in approaches()]
    tops = [crown(q, loose) if only is None or q.intersects(only) else None for q, _ in items]
    mid = [None if c is None else float(np.median(c[2][c[4]])) for c in tops]
    group = list(range(len(items)))

    def head(k):
        while group[k] != k:
            k = group[k]
        return k

    T2 = shapely.STRtree([q for q, _ in items])
    for k, (q, _) in enumerate(items):
        for o in T2.query(q, predicate="intersects"):
            if o > k and mid[k] is not None and mid[o] is not None:
                both = q.intersection(items[o][0])
                if both.area > 4:
                    c = np.array([both.representative_point().coords[0]])
                    if abs(at(tops[k], c)[0] - at(tops[o], c)[0]) < 1.0:
                        group[head(o)] = head(k)
    sets = {}
    for k in range(len(items)):
        if mid[k] is not None:
            sets.setdefault(head(k), []).append(k)
    out = []
    WT = shapely.STRtree([l for l, _ in ways])
    for ks in list(sets.values())[turn::of]:
        whole = shapely.unary_union([items[k][0].buffer(0.15, join_style="mitre") for k in ks]).simplify(0.2)
        for q in getattr(whole, "geoms", [whole]):
            if q.area < 14 or only is not None and not q.intersects(only):
                continue
            q = closed(q)
            c = crown(q, loose)
            if c is None:
                continue
            over = c[2] - c[3]
            if np.percentile(over[c[4]], 90) < 2 and not len(wet.query(q, predicate="intersects")):
                continue
            ends = mouths(q, top=c if loose else None)
            more = shapely.unary_union([q, *(strip(m) for m in ends if len(m["line"]) > 1)])
            q = (
                max(getattr(more, "geoms", [more]), key=lambda g: g.area)
                .buffer(1.5, join_style="mitre")
                .buffer(-1.5, quad_segs=3)
                .simplify(0.1)
            )
            q = closed(q)
            c = pinned(crown(q, loose), q, ends, 5.0 if loose else PULL)
            v, t = fill(q, 3.0, 5.0, 4.4, 3.0)
            if not len(t):
                continue
            rim = rims(q, v, [(*m["at"], *m["way"], m["half"], m["kind"]) for m in ends])
            z = at(c, v)
            g = []
            for r in (q.exterior, *q.interiors):
                b = np.array(shapely.segmentize(r, 3.0).coords)
                g.append(np.round(np.c_[b, at(c, b)], 2).tolist())
            roads = []
            mine = [ways[i] for i in WT.query(q, predicate="intersects")] + [
                m["on"] for m in ends if m["on"][0].length > 6
            ]
            for s, tags in carriage(q, mine[: len(mine) - sum(m["on"][0].length > 6 for m in ends)], ends):
                b = np.array(shapely.segmentize(s, 3.0).coords)
                w, n = wide(tags)
                roads.append(
                    {"line": np.round(np.c_[b, at(c, b)], 2).tolist(), "wide": w, "lanes": n, "way": tags["highway"]}
                )
            y, x = c[2].shape
            frames = truss(q) if any(w in next((items[k][1] for k in ks if items[k][1]), "") for w in STEEL) else []
            out.append(
                {
                    "truss": frames,
                    "name": next((items[k][1] for k in ks if items[k][1]), ""),
                    "dry": int(not len(wet.query(q, predicate="intersects"))),
                    "ends": [[*np.round([*m["at"], *m["way"], m["half"]], 2).tolist(), m["kind"]] for m in ends],
                    "piers": piers(q, c, mine, L, Lt, frames),
                    "rings": g,
                    "v": np.round(np.c_[v, z, rim], 2).ravel().tolist(),
                    "t": t.ravel().tolist(),
                    "grid": {
                        "x": float(c[0]),
                        "y": float(c[1]),
                        "n": len(range(0, x, 2)),
                        "z": np.round(c[2][::2, ::2], 2).ravel().tolist(),
                    },
                    "roads": roads,
                }
            )
    return out


def spans(each=map, of=1):
    f = HERE / os.environ.get("BRIDGES", "cache/bridges40.json")
    if f.exists():
        return f.read_bytes()
    d = json.dumps(
        {
            "decks": mended([d for part in each(functools.partial(decks, None, of=of), range(of)) for d in part])[0],
            "spans": json.loads((HERE / "cache/bridges3.json").read_text()),
        },
        separators=(",", ":"),
    ).encode()
    k = HERE / f"cache/tmp_bridges_{os.getpid()}"
    k.write_bytes(d)
    os.replace(k, f)
    return d


def through(roads, high, least=3.0, most=40.0):
    """The lane lines of a deck without holes: the line of an approach starts where the line of the bridge stops, not some metres further on."""
    out = [{**r, "line": [*r["line"]]} for r in roads]
    cars = [r for r in out if r["lanes"]]
    for r in cars:
        for e in (0, -1):
            p = np.array(r["line"][e][:2])
            u = p - np.array(r["line"][1 if e == 0 else -2][:2])
            u = u / (np.hypot(*u) or 1)
            best = None
            for o in cars:
                if o is r or o["way"] != r["way"]:
                    continue
                for q in (o["line"][0], o["line"][-1]):
                    v = np.array(q[:2]) - p
                    d = np.hypot(*v)
                    if d < (best[0] if best else most) and (d <= least or v @ u / d > 0.94):
                        best = (d, q)
                if shapely.LineString([v[:2] for v in o["line"]]).distance(shapely.Point(p)) <= least:
                    best = (0, None)
                    break
            if best and best[0] > least:
                b = shapely.get_coordinates(shapely.segmentize(shapely.LineString([best[1][:2], p]), 3.0))[:-1]
                more = np.round(np.c_[b, high(b)], 2).tolist()
                r["line"] = [*more, *r["line"]] if e == 0 else [*r["line"], *more[::-1]]
    return out


def whole(b):
    from scipy.interpolate import LinearNDInterpolator

    v = np.array(b["v"]).reshape(-1, 4)
    f = LinearNDInterpolator(v[:, :2], v[:, 2])
    near = cKDTree(v[:, :2])

    def high(p):
        z = f(p)
        return np.where(np.isnan(z), v[near.query(p)[1], 2], z)

    return {**b, "roads": through(b["roads"], high)}


def mended(old):
    """The decks with those added that were missing: a bridge of the map that stands clear of the ground and has no deck. A deck that is there keeps its shape, and only its lane lines are completed."""
    poly = lambda b: shapely.Polygon([p[:2] for p in b["rings"][0]], [[p[:2] for p in r] for r in b["rings"][1:]])
    G = [poly(b) for b in old]
    have = shapely.unary_union(G).buffer(1.5)
    bare = []
    for l, t in world()[2]:
        if (
            not bridge(t)
            or KINDS.index(t["highway"]) >= CARS
            and "feet" not in t
            or l.length <= 5
            or max(abs(l.centroid.x), abs(l.centroid.y)) > FAR
            or l.intersection(have).length > 0.5 * l.length
        ):
            continue
        bare.append(l)
    new = [
        b
        for b in (decks(shapely.unary_union([l.buffer(2.0) for l in bare]), loose=True) if bare else [])
        if any(poly(b).intersection(l).length > 0.5 * l.length for l in bare)
        and poly(b).intersection(have).area < 0.3 * poly(b).area
    ]
    return [whole(b) for b in old + new], new


def joined(mine):
    by = {}
    [by.setdefault(t["highway"], []).append((l, t)) for l, t in mine]
    for v in by.values():
        if len(v) < 2:
            yield v[0]
            continue
        u = shapely.unary_union([l for l, _ in v])
        u = shapely.line_merge(u) if u.geom_type == "MultiLineString" else u
        yield from ((g, v[0][1]) for g in getattr(u, "geoms", [u]))


def piers(q, c, mine, L, Lt, frames, every=28.0, least=4.0):
    import soil

    feet_, span = footed(frames)
    out = []
    for p, e, w in feet_:
        top_, low = float(at(c, p[None])[0]), float(soil.standing(p[None])[0])
        if top_ - low > least:
            out.append(np.round([*p, *e, w, top_, low, 1], 2).tolist())
    over = shapely.union_all([carried(), *(l.buffer(1.0) for l, _ in mine)])
    below = [
        (rest, wide(L[k][1])[0] / 2 + 1.0)
        for k in Lt.query(q, predicate="intersects")
        if under(*L[k]) and (rest := L[k][0].intersection(q).difference(over)).length > 5
    ]
    W, Wt = world()[4:6]
    pool = shapely.union_all([W[k] for k in Wt.query(q, predicate="intersects")]).intersection(q.buffer(60))
    deep = pool.buffer(-BANK)
    shapely.prepare(deep)
    for way, tags in joined(mine):
        w, n = wide(tags)
        part = way.intersection(q)
        for s in getattr(part, "geoms", [part]) if n else ():
            if s.geom_type != "LineString" or s.length < every:
                continue
            many = round(s.length / every)
            for k in range(1, many):
                for off in sorted(
                    (0, 3, -3, 6, -6, 9, -9, 12, -12),
                    key=lambda o: deep.contains(s.interpolate(s.length * k / many + o)),
                ):
                    d = s.length * k / many + off
                    p = np.array(s.interpolate(d).coords[0])
                    e = np.array(s.interpolate(min(s.length, d + 1)).coords[0]) - np.array(
                        s.interpolate(max(0, d - 1)).coords[0]
                    )
                    e /= np.hypot(*e) + 1e-9
                    bar = shapely.LineString(
                        [p + [-e[1] * w * 0.4, e[0] * w * 0.4], p - [-e[1] * w * 0.4, e[0] * w * 0.4]]
                    )
                    if all(l.distance(bar) > h for l, h in below):
                        break
                else:
                    continue
                if span is not None and span.contains(shapely.Point(p)):
                    continue
                top_ = float(at(c, p[None])[0])
                low = float(soil.standing(p[None])[0])
                if top_ - low > least and all(np.hypot(*(p - o[:2])) > 12 for o in out):
                    out.append(np.round([*p, *e, w, top_, low, 0], 2).tolist())
    return out


def ridden(line, decks, room, least):
    on = []
    way = lambda l: (
        np.subtract(l.coords[-1], l.coords[0]) / max(1e-6, np.hypot(*np.subtract(l.coords[-1], l.coords[0])))
    )
    for d in decks:
        part = line.intersection(
            shapely.Polygon([v[:2] for v in d["rings"][0]], [[v[:2] for v in h] for h in d["rings"][1:]])
        )
        for r in d["roads"] if not part.is_empty else []:
            if not r["lanes"]:
                continue
            axis = shapely.LineString([v[:2] for v in r["line"]])
            both = part.intersection(axis.buffer(room or r["wide"] / 2 + 1, cap_style="flat"))
            for p in getattr(both, "geoms", [both]):
                if p.geom_type == "LineString" and p.length > 1:
                    near = shapely.ops.substring(
                        axis, *sorted(axis.project(shapely.Point(p.coords[k])) for k in (0, -1))
                    )
                    near.geom_type == "LineString" and abs(way(near) @ way(p)) > 0.94 and on.append(p)
    return on if on and shapely.union_all(on).length > min(least, 0.8 * line.length) else []


def ducks(line, near):
    """Whether a line also passes under one of these decks. The page has one mark for a whole line, so on the deck it would jump up to the bridge above it; it stays on the ground."""
    on, off = (
        shapely.union_all(
            [shapely.Polygon([v[:2] for v in d["rings"][0]]) for d in near if bool(ridden(line, [d], None, 1.0)) == k]
        )
        for k in (True, False)
    )
    return line.intersection(off).difference(on).length > 3


def boarded(ways, decks):
    T = shapely.STRtree([shapely.box(*shapely.LineString([v[:2] for v in d["rings"][0]]).bounds) for d in decks])
    out = []
    for w in ways:
        line = shapely.LineString(np.reshape(w[9:], (-1, 2)))
        near = [decks[k] for k in T.query(line, predicate="intersects")] if not w[7] else []
        out.append([*w[:7], 1, *w[8:]] if near and ridden(line, near, None, 12.0) and not ducks(line, near) else w)
    return out


@functools.lru_cache(1)
def cover():
    B = json.loads(spans())["decks"]
    G = [shapely.Polygon([p[:2] for p in b["rings"][0]], [[p[:2] for p in r] for r in b["rings"][1:]]) for b in B]
    return B, G, shapely.STRtree(G)


def outside(b, hole, far=1.2):
    b = b[:-1]
    e = np.roll(b, -1, 0) - np.roll(b, 1, 0)
    n = np.c_[e[:, 1], -e[:, 0]] / np.maximum(np.hypot(*e.T), 1e-6)[:, None]
    n = n if shapely.LinearRing(b).is_ccw else -n
    p = b + (-n if hole else n) * far
    return np.vstack([p, p[:1]])


def top(x, y):
    B, G, T = cover()
    best = None
    for k in T.query(shapely.Point(x, y), predicate="intersects"):
        g = B[k]["grid"]
        z = g["z"][
            min(len(g["z"]) // g["n"] - 1, int((y - g["y"]) / 2)) * g["n"] + min(g["n"] - 1, int((x - g["x"]) / 2))
        ]
        best = (z, B[k]["dry"]) if best is None or z > best[0] else best
    return best


SHOULDER = 1.9


def walkless(b):
    """A deck that carries a motorway or its ramps only. Nobody walks there, so it has a narrow kerb in place of the pavement of a street bridge."""
    return bool(b["roads"]) and all(r["way"] in ("motorway", "motorway_link") for r in b["roads"])


@functools.lru_cache(1)
def served():
    import soil

    d = json.loads(spans())
    P, T, *_ = world()
    for b in d["decks"]:
        r = np.array(b["rings"][0])
        q = shapely.Polygon(r[:, :2])
        high = float(np.median(r[:, 2] - sample(r[:, :2])[0]))
        near = [
            int(k)
            for k in T.query(q.buffer(2.0), predicate="intersects")
            if P[k][1].area > 150 and not P[k][1].buffer(2).contains(q)
        ]
        b["closed"] = int(
            b["dry"] and high > 6 and q.area < 1200 and not any(x["lanes"] for x in b["roads"]) and len(near) > 1
        )
        for k, ring in enumerate(b["rings"]):
            a = np.array(ring)[:, :3]
            b["rings"][k] = np.round(np.c_[a, soil.drawn(outside(a[:, :2], k))], 2).tolist()
        b["aprons"] = aprons(b, soil.drawn)
        if walkless(b):
            b["v"][3::4] = [round(r + SHOULDER, 2) for r in b["v"][3::4]]
            b["aprons"] = [
                [round(c + SHOULDER, 2) if k in (3, 3 + len(a) // 2) else c for k, c in enumerate(a)]
                for a in b["aprons"]
            ]
    import plaza

    d["decks"] = [plaza.settled(b) for b in d["decks"]]
    return d


if __name__ == "__main__":
    import sys
    import time

    if sys.argv[1:2] == ["mend"]:
        d = json.loads((HERE / sys.argv[2]).read_bytes())
        d["decks"], new = mended(d["decks"])
        k = HERE / f"cache/tmp_bridges_{os.getpid()}"
        k.write_text(json.dumps(d, separators=(",", ":")))
        os.replace(k, HERE / sys.argv[3])
        print(len(new), "decks added, now", len(d["decks"]))
        sys.exit()
    t = time.time()
    b = spans()
    d = json.loads(b)["decks"]
    print(
        len(d),
        "decks",
        round(len(b) / 1e6, 2),
        "MB",
        round(time.time() - t, 1),
        "s",
        sum(x["dry"] for x in d),
        "over streets",
    )
    [
        print(x["name"], len(x["v"]) // 4, "points", len(x["roads"]), "roads")
        for x in sorted(d, key=lambda x: -len(x["v"]))[:12]
    ]
