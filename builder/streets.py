import collections
import functools
import json
import math

import cv2
import numpy as np
import shapely
from scipy.ndimage import binary_closing, binary_opening, gaussian_filter1d, minimum_filter1d
from scipy.spatial import cKDTree

import osm
from home import DATA, HERE
from land import CELL, MX, MY, local, to, world

REACH = 3700
STEP = 2.0
SOFT = 3.0
RAY = 17.0
NEAR = 3.4
RANK = {
    "motorway": 6,
    "trunk": 5,
    "primary": 4,
    "secondary": 3,
    "tertiary": 2,
    "unclassified": 1,
    "residential": 1,
    "living_street": 0,
    "busway": 2,
    "service": -1,
}
LANE = {
    "Driving": "drive",
    "Bus": "bus",
    "Biking": "bike",
    "Parking": "park",
    "SharedLeftTurn": "turn",
    "Construction": "drive",
    "Shoulder": "strip",
}
TURN = {
    "left": "left",
    "slight_left": "left",
    "sharp_left": "left",
    "through": "through",
    "right": "right",
    "slight_right": "right",
    "sharp_right": "right",
}
WAY = {"Fwd": 1, "Back": -1}
rank = lambda c: RANK[c.replace("_link", "")]
parts = lambda g, kind="Polygon": [q for q in getattr(g, "geoms", [g]) if q.geom_type == kind and not q.is_empty]


def unit(v):
    return v / (np.hypot(*v) or 1)


def turn(a, b):
    return abs(math.degrees(math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])))


def far(lon1, lat1, lon2, lat2):
    a, b = math.radians(lat1), math.radians(lat2)
    h = math.sin((b - a) / 2) ** 2 + math.cos(a) * math.cos(b) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))


def framer(b):
    w, h = (
        far(b["min_lon"], b["min_lat"], b["max_lon"], b["min_lat"]),
        far(b["min_lon"], b["min_lat"], b["min_lon"], b["max_lat"]),
    )

    def f(pts):
        a = np.array([[p["x"], p["y"]] for p in pts], float) / 1e4
        x, y = to.transform(
            b["min_lon"] + a[:, 0] / w * (b["max_lon"] - b["min_lon"]),
            b["min_lat"] + (h - a[:, 1]) / h * (b["max_lat"] - b["min_lat"]),
        )
        return np.c_[x - MX, y - MY]

    return f


def lane(l, turns):
    t = l["lt"]
    kind = "median" if isinstance(t, dict) else LANE.get(t)
    way = 0 if kind in ("median", "park", "strip", "turn") else WAY[l["dir"]]
    return {"kind": kind, "way": way, "wide": l["width"] / 1e4, **({"turns": turns} if turns else {})}


def turned(lanes, t, one):
    for way, key in ((1, "turn:lanes:forward"), (-1, "turn:lanes:backward")):
        s = t.get(key) or (t.get("turn:lanes") if one and way == 1 else None)
        mine = [l for l in lanes if l["way"] == way and l["kind"] in ("drive", "bus")]
        mine = mine if way == 1 else mine[::-1]
        if s and len(s.split("|")) == len(mine):
            for l, v in zip(mine, s.split("|")):
                now = sorted({TURN[q] for q in v.split(";") if q in TURN})
                if now:
                    l["turns"] = now
    return lanes


def graph():
    d = osm.streets2()
    f = framer(d["gps_bounds"])
    ways, tags = osm.osm()
    R = dict(d["roads"])
    I = dict(d["intersections"])
    edges = {}
    nodes = {}
    for i, r in R.items():
        t = ways[r["osm_ids"][0]]["tags"]
        line = f(r["reference_line"]["pts"])
        lanes = [lane(l, None) for l in r["lane_specs_ltr"] if l["lt"] != "Sidewalk"]
        if (
            not lanes
            or np.hypot(*line.T).min() > REACH
            or t.get("tunnel") == "building_passage"
            or t.get("covered") == "yes"
        ):
            continue
        place = (
            "tunnel"
            if t.get("tunnel") not in (None, "no")
            else "bridge"
            if t.get("bridge") not in (None, "no")
            else "ground"
        )
        one = t.get("oneway") in ("yes", "-1", "1")
        edges[int(i)] = {
            "id": int(i),
            "osm": r["osm_ids"],
            "from": r["src_i"],
            "to": r["dst_i"],
            "name": t.get("name", ""),
            "class": r["highway_type"],
            "place": place,
            "level": int(r["layer"]),
            "at": line,
            "trim": [r["trim_start"] / 1e4, r["trim_end"] / 1e4],
            "lanes": turned(lanes, t, one),
            "tags": t,
            "speed": round(r["speed_limit"] * 3.6 / 1e4) if r.get("speed_limit") else 50,
        }
    for i, n in I.items():
        nodes[int(i)] = {"osm": n["osm_ids"], "control": n["control"], "ring": f(n["polygon"]["rings"][0]["pts"])}
    return nodes, edges


def merged(nodes, edges):
    main = {i: e for i, e in edges.items() if e["class"] != "service"}
    arms = collections.defaultdict(list)
    for i, e in edges.items():
        arms[e["from"]].append((i, 0))
        arms[e["to"]].append((i, 1))
    head = {n: n for n in arms}
    spot = {n: edges[a[0][0]]["at"][-a[0][1]] for n, a in arms.items()}
    members = {n: [n] for n in arms}

    def top(n):
        while head[n] != n:
            n = head[n]
        return n

    busy = lambda n: sum(i in main for i, _ in arms[n])
    for i, e in sorted(main.items(), key=lambda q: shapely.LineString(q[1]["at"]).length):
        long = shapely.LineString(e["at"]).length
        if long > 36:
            break
        if (
            long - sum(e["trim"]) > 4
            or min(busy(e["from"]), busy(e["to"])) < 2
            or max(busy(e["from"]), busy(e["to"])) < 3
        ):
            continue
        a, b = top(e["from"]), top(e["to"])
        if a != b and np.ptp([spot[n] for n in members[a] + members[b]], axis=0).max() < 46:
            head[b] = a
            members[a] += members.pop(b)
    return {n: top(n) for n in arms}, members, arms, spot


def pairs(n, members, arms, edges, inner):
    ends = [(i, k) for m in members for i, k in arms[m] if edges[i]["class"] != "service" and i not in inner]
    look = []
    for i, k in ends:
        l = shapely.LineString(edges[i]["at"] if k == 0 else edges[i]["at"][::-1])
        a, b = np.array(l.coords[0]), np.array(l.interpolate(min(l.length, 18.0)).coords[0])
        look.append((a, unit(b - a)))
    flow = lambda i, k: 0 if any(l["way"] == -1 for l in edges[i]["lanes"]) else 1 if k == 1 else -1
    cost = []
    for x in range(len(ends)):
        for y in range(x):
            (i, k), (j, m) = ends[x], ends[y]
            (a, u), (b, v) = look[x], look[y]
            if i == j or flow(i, k) * flow(j, m) > 0 or edges[i]["place"] == "tunnel" != edges[j]["place"]:
                continue
            bend = turn(-u, v)
            gap = b - a
            skew = (turn(-u, gap) + turn(gap, v)) / 2 if np.hypot(*gap) > 4 else 0
            same = edges[i]["name"] == edges[j]["name"] != ""
            if len(ends) == 2 and bend < 100 or bend < (50 if same else 24) and skew < 38:
                cost.append(
                    (
                        bend + skew - (60 if same else 0) + 12 * abs(rank(edges[i]["class"]) - rank(edges[j]["class"])),
                        x,
                        y,
                    )
                )
    used = set()
    out = {}
    for _, x, y in sorted(cost):
        if x not in used and y not in used:
            used |= {x, y}
            out[ends[x]] = ends[y]
            out[ends[y]] = ends[x]
    return out


def runs(edges, inner, nodes2, members, arms):
    mate = {}
    for n, m in members.items():
        mate |= pairs(n, m, arms, edges, inner)
    left = {i for i, e in edges.items() if i not in inner}
    out = []
    while left:
        i = min(left)
        run = [(i, 0)]
        left.discard(i)
        for side in (1, 0):
            j, k = run[-1] if side else run[0]
            at = (j, 1 - k) if side else (j, k)
            while at in mate:
                j, k = mate[at]
                if j not in left:
                    break
                left.discard(j)
                one = (j, k) if side else (j, 1 - k)
                run.insert(len(run) if side else 0, one)
                at = (j, 1 - k)
        out.append(run)
    return out


def smooth(at, soft=SOFT, step=STEP):
    pad = min(int(4 * soft / step), len(at) - 1)
    if pad < 1:
        return at
    wide = np.concatenate([2 * at[0] - at[1 : pad + 1][::-1], at, 2 * at[-1] - at[-pad - 1 : -1][::-1]])
    return gaussian_filter1d(wide, soft / step, axis=0, mode="nearest")[pad : pad + len(at)]


def spine(run, edges):
    c = []
    mark = []
    for i, k in run:
        p = edges[i]["at"]
        p = p if k == 0 else p[::-1]
        if c and np.hypot(*(np.array(c[-1]) - p[0])) < 0.05:
            p = p[1:]
        c += p.tolist()
        mark.append(len(c) - 1)
    l = shapely.LineString(c)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(c), axis=0).T))]
    n = max(3, int(round(l.length / STEP)) + 1)
    s = np.linspace(0, l.length, n)
    at = smooth(np.array([l.interpolate(v).coords[0] for v in s]))
    e = np.gradient(at, axis=0)
    e /= np.hypot(*e.T)[:, None] + 1e-9
    spans = []
    for q, (i, k) in enumerate(run):
        a = 0 if q == 0 else d[mark[q] - (len(edges[i]["at"]) - 1)]
        spans.append((max(0, a), d[mark[q]]))
    return {"at": at, "s": s, "normal": np.c_[-e[:, 1], e[:, 0]], "run": run, "spans": spans}


@functools.lru_cache(1)
def survey():
    out = []
    for f in json.loads((HERE / "cache/city_sidewalks.json").read_text()):
        rings = [shapely.Polygon(np.array(r)[:, :2] - [MX, MY]) for r in f["geometry"]["rings"] if len(r) > 3]
        if not rings:
            continue
        whole = rings[0].buffer(0)
        for r in rings[1:]:
            whole = whole.symmetric_difference(r.buffer(0))
        out += [q for q in parts(whole) if q.area > 1.5]
    return out


def rays(at, way, polys, most):
    lines = [np.array(r.coords)[:, :2] for p in polys for r in (p.exterior, *p.interiors)]
    seg = np.concatenate([np.c_[l[:-1], l[1:]] for l in lines])
    tree = shapely.STRtree(shapely.linestrings(seg.reshape(-1, 2, 2)))
    end = at + way * most
    r, s = tree.query(shapely.linestrings(np.stack([at, end], 1)), predicate="intersects")
    a, b = seg[s, :2], seg[s, 2:]
    d = way[r]
    e = b - a
    w = a - at[r]
    den = d[:, 0] * e[:, 1] - d[:, 1] * e[:, 0]
    t = np.where(abs(den) > 1e-9, (w[:, 0] * e[:, 1] - w[:, 1] * e[:, 0]) / np.where(abs(den) > 1e-9, den, 1), np.inf)
    out = np.full(len(at), np.inf)
    ok = t >= -1e-6
    np.minimum.at(out, r[ok], t[ok])
    return out


@functools.lru_cache(40)
def picture(i, j):
    f = HERE / f"cache/a_{i}_{j}.jpg"
    return (
        cv2.resize(cv2.imread(str(f)), (512, 512), interpolation=cv2.INTER_AREA)[::-1, :, ::-1].astype(np.float32) / 255
        if f.exists()
        else None
    )


def greens(p):
    out = np.full(len(p), np.nan)
    c = np.floor(p / CELL).astype(int)
    order = np.lexsort(c.T)
    at = np.flatnonzero(np.r_[True, np.any(np.diff(c[order], axis=0) != 0, axis=1), True]) if len(p) else [0]
    for a, b in zip(at, at[1:]):
        k = order[a:b]
        im = picture(*map(int, c[k[0]]))
        if im is None:
            continue
        u = ((p[k] - c[k] * CELL) * 4).astype(int).clip(0, 511)
        v = im[u[:, 1], u[:, 0]]
        out[k] = np.where(v.max(1) > 0.13, 2 * v[:, 1] - v[:, 0] - v[:, 2], np.nan)
    return out


def stations(spines, edges, junction, head):
    for p in spines:
        s = p["s"]
        n = len(s)
        p["edge"] = np.zeros(n, int)
        p["mouth"] = np.zeros(n, bool)
        p["place"] = np.zeros(n, int)
        for (i, k), (a, b) in zip(p["run"], p["spans"]):
            e = edges[i]
            on = (s >= a - 1e-6) & (s <= b + 1e-6)
            p["edge"][on] = i
            p["place"][on] = ("ground", "bridge", "tunnel").index(e["place"])
            ends = (e["from"], e["to"]) if k == 0 else (e["to"], e["from"])
            trim = e["trim"] if k == 0 else e["trim"][::-1]
            for node, t, off in ((ends[0], trim[0], s - a), (ends[1], trim[1], b - s)):
                if junction[head[node]]:
                    p["mouth"] |= on & (off < max(t, 5) + 2.5)
        gap = p["edge"] == 0
        if gap.any():
            p["mouth"] |= gap
            have = np.flatnonzero(~gap)
            p["edge"][gap] = p["edge"][have[np.abs(np.flatnonzero(gap)[:, None] - have[None]).argmin(1)]]


def across(e, back):
    l = e["lanes"][::-1] if back else e["lanes"]
    return [{**x, "way": -x["way"] if back else x["way"]} for x in l]


def sections(p, edges):
    out = []
    last = None
    for (i, k), (a, b) in zip(p["run"], p["spans"]):
        e = edges[i]
        sign = (e["place"], tuple((l["kind"], l["way"], round(l["wide"], 1)) for l in across(e, k)))
        if sign == last:
            out[-1][1] = b
            out[-1][2].append((i, k))
        else:
            out.append([a, b, [(i, k)]])
        last = sign
    return out


FIX = json.loads((HERE / "streets_fix.json").read_text())
BACK = {"alley": 2.1, "driveway": 1.7}


def rebuilt(e, mid):
    return next(
        (
            f
            for f in FIX
            if e["name"] == f["street"]
            and f["box"][0] <= mid[0] <= f["box"][2]
            and f["box"][1] <= mid[1] <= f["box"][3]
        ),
        None,
    )


HOMES = {
    "detached",
    "house",
    "terrace",
    "semidetached_house",
    "semi",
    "garage",
    "shed",
    "bungalow",
    "garages",
    "residential_garage",
    "carport",
}


def fronted(p, a, wall, grass, keep, some, offs):
    out = []
    for side in (0, 1):
        w, k = wall[side], p["kerb"][side]
        near = np.isfinite(w) & (w - k > 1.2) & (w - k < 9.0) & ~p["mouth"] & (p["place"] == 0)
        green = np.zeros(len(k))
        rows = some[keep] - a
        g = grass[side][keep]
        if len(rows):
            m = (
                (offs[None] > k[rows][:, None] + 1.0)
                & (offs[None] < np.where(near, w, 0)[rows][:, None] - 0.2)
                & ~np.isnan(g)
            )
            share = np.where(m.any(1), np.where(m, np.nan_to_num(g), 0).sum(1) / np.maximum(m.sum(1), 1), 0)
            green = np.interp(np.arange(len(k)), rows, share)
        on = near & (gaussian_filter1d(green, 3.0, mode="nearest") < 0.3)
        on = binary_opening(binary_closing(np.pad(on, 4), np.ones(5)), np.ones(4))[4:-4] & np.isfinite(w)
        out.append(np.where(on, w, np.nan))
    return out


def kerbs(spines, edges, walks, houses, shops):
    import bridges

    at = np.concatenate([p["at"] for p in spines])
    normal = np.concatenate([p["normal"] for p in spines])
    cut = np.cumsum([0] + [len(p["s"]) for p in spines])
    tree = shapely.STRtree(walks)
    inside = np.zeros(len(at), bool)
    inside[tree.query(shapely.points(at), predicate="intersects")[0]] = True
    hit = [np.where(inside, np.inf, rays(at, normal * sd, walks, RAY)) for sd in (1, -1)]
    wall = [rays(at, normal * sd, houses, RAY) for sd in (1, -1)]
    shop = [
        np.where(np.isfinite(v) & (v < w + 0.05), v, np.nan)
        for v, w in zip([rays(at, normal * sd, shops, RAY) for sd in (1, -1)], wall)
    ]
    offs = np.arange(1.5, 12.1, 0.25)
    some = np.arange(0, len(at), 2)
    grass = []
    for sd in (1, -1):
        q = (at[some][:, None] + normal[some][:, None] * sd * offs[None, :, None]).reshape(-1, 2)
        g, s = bridges.sample(q)
        v = greens(q)
        v = np.where(s - g > 2.0, np.nan, v).reshape(len(some), -1)
        grass.append(v)
    tar = np.nanmedian(np.concatenate([v[:, offs < 3.1] for v in grass], 1), 1)
    grass = [np.where(np.isnan(v), np.nan, v - tar[:, None] > 0.035) for v in grass]
    for n, p in enumerate(spines):
        a, b = cut[n], cut[n + 1]
        keep = (some >= a) & (some < b)
        k = [np.full(b - a, np.nan) for _ in (0, 1)]
        p["free"] = [np.zeros(b - a, bool) for _ in (0, 1)]
        p["sections"] = []
        p["band"] = []
        p["wall"] = [w[a:b] for w in wall]
        p["paved"] = [h[a:b] for h in hit]
        for s0, s1, mine in sections(p, edges):
            on = (p["s"] >= s0 - 1e-6) & (p["s"] <= s1 + 1e-6)
            open_ = on & ~p["mouth"]
            lanes = across(edges[mine[0][0]], mine[0][1])
            half = sum(l["wide"] for l in lanes) / 2
            look = open_ if open_.sum() > 2 else on
            nom = []
            src = []
            first = edges[mine[0][0]]
            fix = rebuilt(first, p["at"][on].mean(0)) if on.any() else None
            small = first["class"] == "service"
            for side in (0, 1):
                if small or fix:
                    v = (
                        BACK.get(first["tags"].get("service"), 2.7)
                        if small
                        else sum(l["kind"] != "bike" for l in lanes) * fix["lane"] / 2 + 0.3
                    )
                    nom.append(v)
                    src.append("tags" if small else "photo")
                    k[side][on] = v
                    if fix:
                        p["band"].append((side, s0, s1))
                    continue
                d = hit[side][a:b]
                fin = look & np.isfinite(d) & (d > max(1.3, 0.5 * half)) & (d < half + NEAR + 3)
                med = float(np.median(d[fin])) if fin.any() else np.inf
                prof = grass[side][keep][look[some[keep] - a]]
                count = (~np.isnan(prof)).sum(0) if len(prof) else np.zeros(len(offs))
                f = (
                    np.where(count > 5, np.nansum(prof, 0) / np.maximum(count, 1), np.nan)
                    if len(prof)
                    else np.full(len(offs), np.nan)
                )
                between = f[(offs > half + 0.5) & (offs < med - 0.3)]
                known = np.isfinite(between).sum() > 1
                verge = med - half > 1.3 and (np.nanmean(between) > 0.3 if known else med - half > NEAR)
                edge = next(
                    (
                        o
                        for o, v, w in zip(offs, f, np.r_[f[2:], np.nan, np.nan])
                        if o >= 0.7 * half and v > 0.45 and w > 0.45
                    ),
                    None,
                )
                clear = f[(offs < (edge or 0) - 0.6)]
                seen = edge is not None and edge < half + NEAR and np.isfinite(clear).any() and np.nanmean(clear) < 0.2
                if (
                    fin.sum() > 0.35 * look.sum()
                    and med - half <= (5.6 if known and rank(edges[mine[0][0]]["class"]) > 0 else NEAR)
                    and not verge
                ):
                    nom.append(med)
                    src.append("survey")
                    good = on & np.isfinite(d) & (abs(d - med) < np.where(p["mouth"], 1.0, 4.6))
                    k[side][good] = d[good]
                    p["free"][side] |= good
                else:
                    nom.append(min(edge, med - 0.2) if seen else min(half + 0.35, med - 0.2))
                    src.append("photo" if seen else "tags")
                    k[side][open_ if open_.any() else on] = max(nom[-1], 0.6 * half)
                nom[-1] = max(nom[-1], 0.6 * half)
            p["sections"].append({"from": s0, "to": s1, "run": mine, "lanes": lanes, "kerb": nom, "source": src})
        for side in (0, 1):
            v = k[side]
            ok = ~np.isnan(v)
            if not ok.any():
                v[:] = p["sections"][0]["kerb"][side]
                ok[:] = True
            v = np.interp(p["s"], p["s"][ok], v[ok])
            v = eased(v, p["free"][side])
            w = wall[side][a:b]
            d = hit[side][a:b]
            v = np.where(
                p["free"][side],
                v,
                np.minimum(v, capped(np.where(np.isfinite(d) & (d > np.maximum(1.6, 0.55 * v)), d, 20.0), 9, 2.0)),
            )
            p.setdefault("kerb", []).append(
                np.minimum(
                    v,
                    capped(
                        np.where(
                            np.isfinite(w) & (w > 2.0),
                            np.maximum(w - np.where(np.isfinite(shop[side][a:b]) & ~p["free"][side], 2.1, 0.9), 1.4),
                            20.0,
                        )
                    ),
                )
            )
            p["plaza"] = inside[a:b]
        p["front"] = (
            [np.full(b - a, np.nan)] * 2
            if edges[p["run"][0][0]]["class"] == "service"
            else fronted(p, a, [w[a:b] for w in shop], grass, keep, some, offs)
        )


def eased(v, fixed, turns=6):
    soft = v
    for _ in range(turns):
        soft = np.where(fixed, v, gaussian_filter1d(soft, 3.5, mode="nearest"))
    return soft


def capped(top, wide=17, soft=3.0):
    return np.minimum(top, gaussian_filter1d(minimum_filter1d(top, wide, mode="nearest"), soft, mode="nearest"))


def strip(p, a, b, more=0.5):
    k = np.arange(max(0, a), min(len(p["s"]), b))
    out = []
    if len(k) < 2:
        return shapely.Polygon()
    l, r = (p["kerb"][side][k] + np.where(p["free"][side][k], more, 0) for side in (0, 1))
    for c in range(0, len(k) - 1, 10):
        m = slice(c, min(c + 11, len(k)))
        q = shapely.Polygon(
            np.r_[
                p["at"][k[m]] + p["normal"][k[m]] * l[m][:, None],
                (p["at"][k[m]] - p["normal"][k[m]] * r[m][:, None])[::-1],
            ]
        )
        out += parts(shapely.make_valid(q))
    return shapely.unary_union(out)


def ribbon(p, place):
    on = np.r_[False, p["place"] == place, False]
    e = np.flatnonzero(on[1:] != on[:-1])
    return shapely.unary_union([strip(p, a - (a > 0), b + 1) for a, b in zip(e[::2], e[1::2])])


WISH = {"drive": 3.3, "bus": 3.4, "turn": 3.2, "bike": 1.7, "park": 2.3, "median": 1.5, "strip": 0.8}


def fitted(lanes, left, right, cls, bridge=False):
    total = left + right
    out = [{**l} for l in lanes]
    wish = lambda l: WISH[l["kind"]] + (0.2 if rank(cls) >= 3 and l["kind"] == "drive" else 0)
    spare = total - sum(map(wish, out))
    street = 0 <= rank(cls) <= 4 and not bridge
    if spare >= 1.9 and street and not any(l["kind"] == "park" for l in out):
        right_first = [(len(out), 1), (0, -1)]
        room = [q for q in right_first if out[q[0] - 1 if q[1] > 0 else 0]["kind"] != "bike"]
        for at, _ in sorted((room or right_first)[: 2 if spare >= 4.2 else 1], reverse=True):
            out.insert(at, {"kind": "park", "way": 0, "wide": 0})
            spare -= WISH["park"]
    w = np.array([wish(l) for l in out])
    soft = np.array([l["kind"] in ("drive", "bus", "turn") for l in out], float)
    soft = soft if soft.any() else np.ones(len(out))
    if spare < 0:
        scale = total / w.sum() if soft.sum() == 0 or (w * soft).sum() + spare < 2.3 * soft.sum() else None
        w = w * scale if scale else w + soft * spare / soft.sum()
    else:
        more = min(spare / soft.sum(), 0.45 if len(out) > 1 else 9)
        w = w + soft * more
        spare -= more * soft.sum()
        sides = [k for k in (0, len(out) - 1) if out[k]["kind"] in ("park",)] or None
        if spare > 0.05 and sides:
            w[sides] += spare / len(sides)
        elif spare > 0.05:
            for k, at in ((spare / 2, len(out)), (spare / 2, 0)):
                out.insert(at, {"kind": "strip", "way": 0, "wide": 0})
                w = np.insert(w, at, k)
    for l, v in zip(out, w):
        l["wide"] = float(v)
    return out


def edges_of(sec):
    return sec["kerb"][0] - np.r_[0, np.cumsum([l["wide"] for l in sec["lanes"]])]


def matched(a, b):
    A, B = edges_of(a), edges_of(b)
    n, m = len(a["lanes"]), len(b["lanes"])
    cost = np.zeros((n + 1, m + 1))
    step = {}
    for i in range(n, -1, -1):
        for j in range(m, -1, -1):
            if i == n and j == m:
                continue
            best = []
            if i < n and j < m:
                x, y = a["lanes"][i], b["lanes"][j]
                best.append(
                    (
                        abs(A[i] + A[i + 1] - B[j] - B[j + 1]) / 2
                        + (0 if (x["kind"], x["way"]) == (y["kind"], y["way"]) else 5)
                        + cost[i + 1, j + 1],
                        "both",
                    )
                )
            if i < n:
                best.append((a["lanes"][i]["wide"] * 0.8 + cost[i + 1, j], "a"))
            if j < m:
                best.append((b["lanes"][j]["wide"] * 0.8 + cost[i, j + 1], "b"))
            cost[i, j], step[i, j] = min(best)
    i = j = 0
    ta, tb = [[] for _ in A], [[] for _ in B]
    pairs2 = []
    while (i, j) in step:
        s = step[i, j]
        if s == "both":
            for q in (0, 1):
                v = (A[i + q] + B[j + q]) / 2
                ta[i + q].append(v)
                tb[j + q].append(v)
            pairs2.append((i, j))
            i += 1
            j += 1
        elif s == "a":
            i += 1
        else:
            j += 1

    def fill(t, own):
        v = np.array([np.mean(x) if x else np.nan for x in t])
        ok = ~np.isnan(v)
        if not ok.any():
            return own.copy()
        v[0] = v[0] if ok[0] else v[ok][0]
        v[-1] = v[-1] if ok[-1] else v[ok][-1]
        for k in range(1, len(v)):
            if np.isnan(v[k]):
                v[k] = v[k - 1]
        return np.minimum.accumulate(v)

    return fill(ta, A), fill(tb, B), pairs2


def fewer(lanes, total):
    out = list(lanes)
    go = lambda: [k for k, l in enumerate(out) if l["kind"] in ("drive", "bus", "turn")]
    rest = sum(WISH[l["kind"]] for l in out if l["kind"] in ("bike", "strip", "median"))
    while len(go()) > 1 and (total - rest) / len(go()) < 2.55:
        n = {w: sum(out[k]["way"] == w for k in go()) for w in (1, -1)}
        w = max(n, key=lambda w: (n[w], w == 1))
        if n[w] < 2 and n[-w]:
            break
        out.pop([k for k in go() if out[k]["way"] == w][-1 if w == 1 else 0])
    return out


def tracked(spines, half=1.55, least=12):
    at = np.concatenate([p["at"] for p in spines])
    normal = np.concatenate([p["normal"] for p in spines])
    cut = np.cumsum([0] + [len(p["s"]) for p in spines])
    mouth = np.concatenate([p["mouth"] for p in spines])
    kerb = [np.concatenate([p["kerb"][side] for p in spines]) for side in (0, 1)]
    T = cKDTree(at)
    room = [np.full(len(at), np.inf) for _ in range(2)]
    for e in json.loads((DATA / "paths.json").read_text())["elements"]:
        t = e.get("tags", {})
        if (
            e["type"] != "way"
            or "geometry" not in e
            or t.get("highway") != "cycleway"
            or t.get("tunnel") not in (None, "no")
            or t.get("bridge") not in (None, "no")
        ):
            continue
        q = shapely.LineString(np.array(local([[g["lon"], g["lat"]] for g in e["geometry"]])))
        n = int(q.length)
        if n < least:
            continue
        d = np.arange(0, n + 0.5)
        p, u = (
            shapely.get_coordinates(shapely.line_interpolate_point(q, np.clip(d + k, 0, q.length))) for k in (-0.5, 0.5)
        )
        m, u = (p + u) / 2, u - p
        u /= np.maximum(np.hypot(*u.T), 1e-6)[:, None]
        far, k = T.query(m, distance_upper_bound=14.0)
        ok = np.isfinite(far)
        k = np.where(ok, k, 0)
        off = ((m - at[k]) * normal[k]).sum(1)
        flat = abs((u * normal[k]).sum(1)) < 0.3
        for side, sign in ((0, 1), (1, -1)):
            w = off * sign
            on = ok & flat & ~mouth[k] & (w > 1.4) & (w + half - 0.5 < kerb[side][k])
            r = np.flatnonzero(np.diff(np.r_[0, on, 0]))
            for a, b in zip(r[::2], r[1::2]):
                if b - a >= least:
                    np.minimum.at(room[side], k[a:b], w[a:b] - half)
    for p, a, b in zip(spines, cut, cut[1:]):
        p["track"] = [r[a:b] for r in room]


def inner_kerb(p, side):
    return np.minimum(p["kerb"][side], p["track"][side]) if "track" in p else p["kerb"][side]


def squeezed(p, q, v):
    mine = [k for k, l in enumerate(q["lanes"]) if l["kind"] not in ("park", "strip")]
    if not mine:
        return v
    s = p["s"]
    ok = ~p["mouth"]
    room = []
    for side in (0, 1):
        w = inner_kerb(p, side)
        k = np.interp(s, s[ok], w[ok]) if ok.sum() > 1 else w
        room.append(gaussian_filter1d(minimum_filter1d(k, 13, mode="nearest"), 3.5, mode="nearest") - 0.15)
    a, b = mine[0], mine[-1] + 1
    wide = v[a] - v[b]
    scale = np.minimum(1.0, (room[0] + room[1]) / np.maximum(wide, 0.1))
    half = wide * scale / 2
    mid = (v[a] + v[b]) / 2
    to = np.clip(mid, -room[1] + half, room[0] - half)
    out = to + (v - mid) * scale
    out[:a] = np.maximum(v[:a], out[a])
    out[b + 1 :] = np.minimum(v[b + 1 :], out[b])
    return out


def laid(p, edges):
    S = p["sections"]
    n = len(p["s"])
    p["mates"] = []
    for q in S:
        u = (p["s"] >= q["from"]) & (p["s"] <= q["to"])
        q.setdefault("kerbs", q["kerb"])
        q["kerb"] = (
            [
                min(k, float(np.median(t[u][np.isfinite(t[u])]))) if u.any() and np.isfinite(t[u]).mean() > 0.6 else k
                for k, t in zip(q["kerbs"], p["track"])
            ]
            if "track" in p
            else q["kerbs"]
        )
        q["lanes"] = fitted(
            fewer(q["lanes"], sum(q["kerb"])),
            *q["kerb"],
            edges[q["run"][0][0]]["class"],
            edges[q["run"][0][0]]["place"] == "bridge",
        )
        q["base"] = edges_of(q)
        q["ends"] = [None, None]
    for a, b in zip(S, S[1:]):
        u, v, pr = matched(a, b)
        a["ends"][1] = u
        b["ends"][0] = v
        p["mates"].append(pr)
    for q in S:
        s = p["s"]
        long = q["to"] - q["from"]
        T = min(14.0, long / 2)
        ease = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
        w0 = 1 - ease((s - q["from"]) / max(T, 0.1))
        w1 = 1 - ease((q["to"] - s) / max(T, 0.1))
        v = np.repeat(q["base"][:, None], n, 1)
        for w, t in ((w0, q["ends"][0]), (w1, q["ends"][1])):
            if t is not None:
                v = v + (t - q["base"])[:, None] * w[None]
        q["off"] = squeezed(p, q, v)


def aligned(N, near=0.77, long=40.0):
    E, P, at = N["edges"], N["spines"], N["at"]
    arms = collections.defaultdict(list)
    moved = 0
    for (i, k), (n, s, d, node) in at.items():
        e = E[i]
        if i in N["inner"] or e["class"] == "service" or e["place"] == "tunnel":
            continue
        p = P[n]
        length = abs(at[i, 1 - k][1] - s) if (i, 1 - k) in at else 0.0
        mid = s + d * min(1.0, length / 2)
        q = next((q for q in p["sections"] if q["from"] - 1e-6 <= mid <= q["to"] + 1e-6), None)
        if q is None or length < 6:
            continue
        go = {
            w: [m for m, l in enumerate(q["lanes"]) if l["kind"] in ("drive", "bus", "turn") and l["way"] == w]
            for w in (1, -1)
        }
        j = int(np.argmin(abs(p["s"] - s)))
        far = int(np.argmin(abs(p["s"] - (s + d * min(20.0, length)))))
        if far == j:
            continue
        arms[N["head"][node]].append(
            {"p": p, "q": q, "s": s, "d": d, "j": j, "length": length, "go": go, "out": unit(p["at"][far] - p["at"][j])}
        )
    for node, A in arms.items():
        two = [a for a in A if a["go"][1] and a["go"][-1]]
        one = [a for a in A if bool(a["go"][1]) != bool(a["go"][-1])]
        if len(two) != 1 or len(one) != 2:
            continue
        w = two[0]
        flow = lambda a: (1 if a["go"][1] else -1) * a["d"]
        if (
            flow(one[0]) == flow(one[1])
            or one[0]["out"] @ one[1]["out"] < near
            or max(a["out"] @ w["out"] for a in one) > -near
        ):
            continue
        for a in one:
            side = -flow(a) * w["d"]
            g = w["go"][side]
            O = w["q"]["off"]
            want = w["p"]["at"][w["j"]] + w["p"]["normal"][w["j"]] * (O[g[0]][w["j"]] + O[g[-1] + 1][w["j"]]) / 2
            p, q, j = a["p"], a["q"], a["j"]
            mine = a["go"][1] or a["go"][-1]
            have = p["at"][j] + p["normal"][j] * (q["off"][mine[0]][j] + q["off"][mine[-1] + 1][j]) / 2
            push = float((want - have) @ p["normal"][j])
            x = np.clip(abs(p["s"] - a["s"]) / min(long, a["length"] * 0.8), 0, 1)
            q["off"] = q["off"] + push * (1 - x * x * (3 - 2 * x))[None] * ((p["s"] - a["s"]) * a["d"] >= -1e-6)
            moved += 1
    return moved


def apart(N, reach=17.0, gap=0.3):
    P = N["spines"]
    A, T, L, R, W, K, J, H = ([] for _ in range(8))
    for n, p in enumerate(P):
        for m, q in enumerate(p["sections"]):
            go = [k for k, l in enumerate(q["lanes"]) if l["kind"] in ("drive", "bus", "turn", "bike") and l["way"]]
            ways = {q["lanes"][k]["way"] for k in go}
            if len(ways) != 1:
                continue
            u = np.flatnonzero((p["s"] >= q["from"]) & (p["s"] <= q["to"]) & (p["place"] != 2))
            f = ways.pop()
            nr = p["normal"][u]
            A.append(p["at"][u])
            T.append(np.c_[nr[:, 1], -nr[:, 0]] * f)
            H.append(nr)
            L.append(q["off"][go[0]][u])
            R.append(-q["off"][go[-1] + 1][u])
            W += [(n, m)] * len(u)
            K.append(p["place"][u])
            J.append(u)
    A, T, H, L, R, K, J = map(np.concatenate, (A, T, H, L, R, K, J))
    W = np.array(W)
    push = np.zeros(len(A))
    far, who = cKDTree(A).query(A, k=24, distance_upper_bound=reach)
    ok = np.isfinite(far)
    i, c = np.nonzero(ok)
    j = who[i, c]
    good = (
        (W[i, 0] != W[j, 0])
        & (K[i] == K[j])
        & ((T[i] * T[j]).sum(1) < -0.94)
        & (abs(((A[j] - A[i]) * T[i]).sum(1)) < 1.6)
    )
    i, j = i[good], j[good]
    d = ((A[j] - A[i]) * H[i]).sum(1)
    back = ((A[i] - A[j]) * H[j]).sum(1)
    over = np.where(d > 0, L[i], R[i]) + np.where(back > 0, L[j], R[j]) + gap - abs(d)
    hit = over > 0
    i, d, over = i[hit], d[hit], over[hit]
    want = -np.sign(d) * over / 2
    order = np.argsort(abs(want))
    push[i[order]] = want[order]
    moved = 0
    for n, m in np.unique(W, axis=0):
        k = np.flatnonzero((W == (n, m)).all(1))
        v = np.zeros(len(P[n]["s"]))
        v[J[k]] = push[k]
        if not v.any():
            continue
        p, q = P[n], P[n]["sections"][m]
        near = np.interp(np.arange(len(v)), J[k], push[k])
        v = gaussian_filter1d(near, 3.0, mode="nearest")
        top = np.full(len(v), np.inf)
        low = -top
        f = p["free"]
        top = np.where(~f[0] & ~p["mouth"], np.maximum(0, p["kerb"][0] - 0.2 - q["off"][0]), np.inf)
        low = np.where(~f[1] & ~p["mouth"], -np.maximum(0, p["kerb"][1] - 0.2 + q["off"][-1]), -np.inf)
        q["off"] = q["off"] + np.clip(v, low, top)[None]
        moved += 1
    return moved


def along(p, off, a, b):
    s = np.unique(np.r_[a, p["s"][(p["s"] > a + 0.3) & (p["s"] < b - 0.3)], b])
    i = lambda v: np.interp(s, p["s"], v)
    return np.c_[i(p["at"][:, 0]) + i(p["normal"][:, 0]) * i(off), i(p["at"][:, 1]) + i(p["normal"][:, 1]) * i(off)]


def trims(spines, edges, junction, head, arms, members, inner):
    at = {}
    for n, p in enumerate(spines):
        for (i, k), (a, b) in zip(p["run"], p["spans"]):
            e = edges[i]
            for end in (0, 1):
                node = e["from"] if end == 0 else e["to"]
                start = (end == 0) == (k == 0)
                at[i, end] = (n, a if start else b, 1 if start else -1, node)
    out = {}
    corners = []
    for c, ms in members.items():
        mine = [
            at[i, k] + (i, k)
            for m in ms
            for i, k in arms[m]
            if i not in inner and edges[i]["class"] != "service" and (i, k) in at
        ]
        if not junction[c]:
            continue
        A = []
        for n, s, d, node, i, k in mine:
            p = spines[n]
            j = np.flatnonzero(
                (p["s"] >= min(s, s + d * 30) - 1e-6) & (p["s"] <= max(s, s + d * 30) + 1e-6) & (p["place"] != 2)
            )
            if len(j) < 2:
                continue
            j = j if d > 0 else j[::-1]
            line = shapely.LineString(p["at"][j])
            A.append(
                {
                    "ground": bool((p["place"][j] == 0).all()),
                    "n": n,
                    "s": s,
                    "d": d,
                    "i": i,
                    "k": k,
                    "line": line,
                    "strip": strip(p, int(j.min()), int(j.max()) + 1, 0.0),
                    "rank": rank(edges[i]["class"]),
                    "way": unit(p["at"][j[min(6, len(j) - 1)]] - p["at"][j[0]]),
                }
            )
        mid = np.mean([np.array(a["line"].interpolate(12.0).coords[0]) for a in A], axis=0) if A else None
        A.sort(key=lambda a: -math.atan2(*(np.array(a["line"].interpolate(14.0).coords[0]) - mid)[::-1]))
        for x, a in enumerate(A):
            t = 0.0
            for b in A:
                if a is b or not 32 < turn(a["way"], b["way"]) < 148:
                    continue
                t = max(
                    [t]
                    + [
                        a["line"].project(shapely.Point(q))
                        for beside in (-2.0, 2.0)
                        for hit in [a["line"].offset_curve(beside).intersection(b["strip"])]
                        for g in getattr(hit, "geoms", [hit])
                        for q in (g.coords if g.geom_type in ("LineString", "Point") else ())
                    ]
                )
            out[a["i"], a["k"]] = min(t + 1.2 if t else 2.0, 24.0, a["line"].length * 0.48)
        for x in range(len(A)):
            a, b = A[x], A[(x + 1) % len(A)]
            if len(A) > 1 and a is not b and a["ground"] and b["ground"] and 32 < turn(a["way"], b["way"]) < 160:
                corners.append((c, a["strip"], b["strip"], 7.0 if max(a["rank"], b["rank"]) >= 2 else 5.0))
    return out, corners, at


def rounded(corners, walks):
    T = shapely.STRtree(walks)
    out = []
    for c, a, b, r in corners:
        q = shapely.unary_union([a, b])
        big = shapely.make_valid(q.buffer(14.0).buffer(-14.0)).difference(q)
        if big.area < 0.3:
            continue
        near = [walks[k] for k in T.query(big, predicate="intersects")]
        paved = shapely.unary_union(near) if near else None
        if paved is not None and big.intersection(paved).area > 0.12 * big.area:
            out += [
                (c, g)
                for g in parts(big.difference(paved))
                if g.area > 0.05
                and g.distance(q) < 0.05
                and g.boundary.intersection(q.buffer(0.05)).length > 0.25 * math.sqrt(g.area)
            ]
        else:
            out += [(c, g) for g in parts(q.buffer(r).buffer(-r).difference(q)) if g.area > 0.05]
    return out


def bands(p):
    out = []
    for side, a, b in p["band"]:
        j = np.flatnonzero((p["s"] >= a - 1e-6) & (p["s"] <= b + 1e-6) & ~p["mouth"])
        d = p["paved"][side]
        for c in np.split(j, np.flatnonzero(np.diff(j) > 1) + 1):
            if len(c) < 2:
                continue
            w = np.where(np.isfinite(d[c]) & (d[c] < 11), d[c] + 0.4, np.nan)
            w = np.where(np.isnan(w), np.nanmedian(w) if np.isfinite(w).any() else p["kerb"][side][c] + 2.4, w)
            n = p["normal"][c] * (1 if side == 0 else -1)
            out += parts(
                shapely.make_valid(
                    shapely.Polygon(
                        np.r_[
                            p["at"][c] + n * (p["kerb"][side][c] - 0.3)[:, None],
                            (p["at"][c] + n * np.maximum(w, p["kerb"][side][c] + 1.8)[:, None])[::-1],
                        ]
                    )
                )
            )
    for side in (0, 1):
        w = p["front"][side]
        j = np.flatnonzero(np.isfinite(w))
        n = p["normal"] * (1 if side == 0 else -1)
        k = p["kerb"][side] + np.where(p["free"][side], 0.3, 0)
        for c in np.split(j, np.flatnonzero(np.diff(j) > 1) + 1):
            if len(c) > 1:
                out += parts(
                    shapely.make_valid(
                        shapely.Polygon(
                            np.r_[p["at"][c] + n[c] * k[c][:, None], (p["at"][c] + n[c] * (w[c] + 0.4)[:, None])[::-1]]
                        )
                    )
                )
    return out


def mapped(walks, edges):
    ways, _ = osm.osm()
    T = shapely.STRtree(walks)
    out = []
    for w in ways.values():
        t = w["tags"]
        if (
            t.get("footway") != "sidewalk"
            or t.get("tunnel") not in (None, "no")
            or t.get("bridge") not in (None, "no")
            or t.get("indoor") == "yes"
        ):
            continue
        l = shapely.LineString(local([(q["lon"], q["lat"]) for q in w["geometry"]]))
        near = [walks[k] for k in T.query(l, predicate="dwithin", distance=1.2)]
        rest = l.difference(shapely.unary_union(near).buffer(1.2)) if near else l
        out += [
            g.buffer(0.95, cap_style="square")
            for g in getattr(rest, "geoms", [rest])
            if g.geom_type == "LineString" and g.length > 4
        ]
    return out


def tagged(spines, edges):
    out = []
    for p in spines:
        for (i, k), (a, b) in zip(p["run"], p["spans"]):
            t = edges[i]["tags"]
            v = t.get("sidewalk") or t.get("sidewalk:both")
            if edges[i]["class"] == "service" or edges[i]["place"] != "ground":
                continue
            for side, name in ((0, "left" if k == 0 else "right"), (1, "right" if k == 0 else "left")):
                if not (v in ("both", "yes", name) or t.get("sidewalk:" + name) == "yes"):
                    continue
                j = np.flatnonzero(
                    (p["s"] >= a - 1e-6) & (p["s"] <= b + 1e-6) & ~(p["paved"][side] < p["kerb"][side] + 5)
                )
                for c in np.split(j, np.flatnonzero(np.diff(j) > 1) + 1):
                    if len(c) > 2:
                        n = p["normal"][c] * (1 if side == 0 else -1)
                        out += parts(
                            shapely.make_valid(
                                shapely.Polygon(
                                    np.r_[
                                        p["at"][c] + n * (p["kerb"][side][c] - 0.2)[:, None],
                                        (p["at"][c] + n * (p["kerb"][side][c] + 1.9)[:, None])[::-1],
                                    ]
                                )
                            )
                        )
    return out


def yielding(guess, streets, crossed=False, kerb=0.35):
    """Paving that no survey has measured gives way to the streets: it stops at the kerb of each street it reaches into. A sidewalk drawn in the map is there, so with `crossed` it gives way only to a street whose middle it crosses. A strip of the width of a kerb stays, so that paving and road still touch."""
    if not guess:
        return guess
    roads = [shapely.buffer(ribbon(p, 0), -kerb) for p in streets]
    T = shapely.STRtree(roads)
    way = [shapely.LineString(p["at"]) for p in streets]
    near = collections.defaultdict(list)
    for g, k in T.query(guess, predicate="intersects").T:
        if not crossed or guess[g].intersects(way[k]):
            near[g].append(roads[k])
    return [
        q
        for g, whole in enumerate(guess)
        for q in (parts(whole.difference(shapely.union_all(near[g]))) if g in near else [whole])
    ]


def strands(spines, edges):
    out = []
    for r, p in enumerate(spines):
        S = p["sections"]
        S and [q.setdefault("off", None) for q in S]
        seen = set()
        s = p["s"]
        for a, q in enumerate(S):
            for l, x in enumerate(q["lanes"]):
                if x["kind"] != "bike" or (a, l) in seen:
                    continue
                chain = []
                c, j = a, l
                while True:
                    seen.add((c, j))
                    chain.append((c, j))
                    nxt = [v for u, v in p["mates"][c] if u == j] if c < len(p["mates"]) else []
                    if not nxt or S[c + 1]["lanes"][nxt[0]]["kind"] != "bike":
                        break
                    c, j = c + 1, nxt[0]
                lo, hi = S[chain[0][0]]["from"], S[chain[-1][0]]["to"]
                m = np.zeros(len(s))
                w = np.zeros(len(s))
                for c, j in chain:
                    on = (s >= S[c]["from"] - 1e-6) & (s <= S[c]["to"] + 1e-6)
                    o = S[c]["off"]
                    m[on] = (o[j] + o[j + 1])[on] / 2
                    w[on] = (o[j] - o[j + 1])[on]
                k = np.flatnonzero((s >= lo - 1e-6) & (s <= hi + 1e-6))
                if len(k) < 3:
                    continue
                m[k] = gaussian_filter1d(m[k], 3, mode="nearest")
                way = x["way"]
                pts = p["at"][k] + p["normal"][k] * m[k][:, None]
                row = np.c_[
                    pts, np.clip(gaussian_filter1d(w[k], 3, mode="nearest"), 1.2, 2.6), p["mouth"][k], p["place"][k]
                ]
                out.append(row if way != -1 else row[::-1])
    return out


def network():
    nodes, edges = graph()
    head, members, arms, spot = merged(nodes, edges)
    inner = {
        i
        for i, e in edges.items()
        if head[e["from"]] == head[e["to"]] and e["class"] != "service" and len(members[head[e["from"]]]) > 1
    }
    busy = {
        n: sum(edges[i]["class"] != "service" and i not in inner for m in ms for i, _ in arms[m])
        for n, ms in members.items()
    }
    junction = {n: v > 2 for n, v in busy.items()}
    spines = [spine(r, edges) for r in runs(edges, inner, None, members, arms)]
    stations(spines, edges, junction, head)
    walks = survey()
    houses = [p for _, p, _ in world()[0]]
    kerbs(
        spines,
        edges,
        walks,
        houses,
        [p for _, p, q in world()[0] if (q.get("class") or q.get("subtype") or "") not in HOMES],
    )
    tracked(spines)
    for p in spines:
        laid(p, edges)
    cut, corners, at = trims(spines, edges, junction, head, arms, members, inner)
    N = {
        "nodes": nodes,
        "edges": edges,
        "head": head,
        "members": members,
        "arms": arms,
        "spot": spot,
        "inner": inner,
        "junction": junction,
        "spines": spines,
        "walks": walks,
        "houses": houses,
        "trims": cut,
        "corners": corners,
        "at": at,
    }
    aligned(N)
    apart(N)
    return N


def sheets(N):
    E, P, W = N["edges"], N["spines"], N["walks"]
    big = [p for p in P if E[p["run"][0][0]]["class"] != "service"]
    small = [p for p in P if E[p["run"][0][0]]["class"] == "service"]
    fixed = yielding([b for p in P for b in bands(p)], big)
    core = [
        shapely.LineString(E[i]["at"]).buffer(sum(l["wide"] for l in E[i]["lanes"]) / 2 + 0.4, cap_style="flat")
        for i in N["inner"]
        if E[i]["place"] == "ground"
    ]
    road = [ribbon(p, 0) for p in big] + core + [g for _, g in rounded(N["corners"], W)]
    return {
        "road": road,
        "pave": W + yielding(mapped(W, E), big, crossed=True) + yielding(tagged(P, E), big),
        "band": fixed,
        "back": [ribbon(p, 0) for p in small],
        "house": N["houses"],
    }


def islands(road, walk, house):
    out = []
    edge = road.buffer(0.2)
    for g in parts(
        road.buffer(4.5).buffer(-4.5).difference(shapely.unary_union([road, walk, house])).buffer(-0.1).buffer(0.1)
    ):
        if g.area < 3 or g.exterior.intersection(edge).length < 0.7 * g.exterior.length:
            continue
        x0, y0, x1, y1 = g.bounds
        q = np.stack(np.meshgrid(np.arange(x0, x1, 0.7), np.arange(y0, y1, 0.7)), -1).reshape(-1, 2)
        q = q[shapely.contains_xy(g, q[:, 0], q[:, 1])]
        v = greens(q) if len(q) else np.zeros(1)
        if not np.isfinite(v).any() or np.nanmean(v > 0.05) < 0.35:
            out.append(g.buffer(0.12))
    return out


def cell(c, near):
    i, j = c
    b = (i * CELL - 14, j * CELL - 14, (i + 1) * CELL + 14, (j + 1) * CELL + 14)
    r, w, f, sv, h = (
        shapely.unary_union([shapely.make_valid(q) for q in near[k]]).intersection(shapely.box(*b))
        for k in ("road", "pave", "band", "back", "house")
    )
    if r.is_empty and w.is_empty and sv.is_empty:
        return None
    r = r.difference(w).difference(f).difference(h.buffer(0.6)).buffer(-0.35).buffer(0.65).buffer(-0.3)
    w = shapely.unary_union([w, f]).difference(r).difference(h)
    fill = shapely.unary_union([w, h]).buffer(1.3).buffer(-1.3).difference(h).difference(r).intersection(w.buffer(2.6))
    w = shapely.unary_union([w, fill]).buffer(-0.25).buffer(0.25)
    w = shapely.unary_union([w, *islands(r, w, h)])
    r2 = shapely.unary_union([r, sv.difference(w).difference(h.buffer(0.3))]).buffer(-0.35).buffer(0.35)
    return tuple(shapely.to_wkb(shapely.simplify(q, 0.02)) for q in (r, r2, w))


def surfaces(N, most=2):
    from concurrent.futures import ProcessPoolExecutor

    S = sheets(N)
    T = {k: shapely.STRtree(v) for k, v in S.items()}
    cs = [(i, j) for i in range(-26, 26) for j in range(-26, 26)]
    near = lambda c, k: [
        S[k][q]
        for q in T[k].query(
            shapely.box(c[0] * CELL - 14, c[1] * CELL - 14, (c[0] + 1) * CELL + 14, (c[1] + 1) * CELL + 14),
            predicate="intersects",
        )
    ]
    with ProcessPoolExecutor(most) as pool:
        return {
            c: v for c, v in zip(cs, pool.map(cell, cs, [{k: near(c, k) for k in S} for c in cs], chunksize=16)) if v
        }


def slim(N):
    return [
        {
            "at": p["at"],
            "normal": p["normal"],
            "left": p["kerb"][0],
            "right": p["kerb"][1],
            "place": p["place"],
            "mouth": p["mouth"],
            "small": N["edges"][p["run"][0][0]]["class"] == "service",
        }
        for p in N["spines"]
    ]
