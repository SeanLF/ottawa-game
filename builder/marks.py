import collections
import math

import numpy as np
import shapely
import shapely.ops
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree

import osm
from land import CELL, local
from streets import along, parts, rank, survey, unit

WHITE, DASH, YELLOW, STOP, BARS, PAIR, ARROW = 1, 2, 3, 4, 5, 6, 7
DRIVE = ("drive", "bus", "turn")
TURNS = {"left": 1, "through": 2, "right": 4}
PLAIN = {"no", "unmarked"}
xy = lambda e: np.array(local([(p["lon"], p["lat"]) for p in e["geometry"]]))


class Road:
    def __init__(self, cells, gaps=()):
        self.road, self.walk = [], []
        for (i, j), v in cells.items():
            b = shapely.box(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL)
            for k, to_ in ((0, self.road), (2, self.walk)):
                to_ += parts(shapely.from_wkb(v[k]).intersection(b))
        self.rt, self.wt = shapely.STRtree(self.road), shapely.STRtree([*self.walk, *gaps])

    def inside(self, l):
        return shapely.unary_union(
            [self.road[k].buffer(0.01) for k in self.rt.query(l, predicate="intersects")]
        ).intersection(l)

    def lands(self, p):
        return len(self.wt.query(shapely.Point(p), predicate="dwithin", distance=1.2)) > 0


def legs(a):
    d = np.diff(a, axis=0)
    keep = np.hypot(*d.T) > 0.3
    a = a[np.r_[True, keep]]
    d = np.diff(a, axis=0)
    h = np.arctan2(d[:, 1], d[:, 0])
    shut = len(a) > 3 and np.hypot(*(a[-1] - a[0])) < 0.5
    bend = lambda u, v: abs((v - u + math.pi) % (2 * math.pi) - math.pi) > math.radians(38)
    k = [q + 1 for q in range(len(h) - 1) if bend(h[q], h[q + 1])]
    if shut and k and not bend(h[-1], h[0]):
        a = np.r_[a[k[0] : -1], a[: k[0] + 1]]
        k = [q - k[0] for q in k[1:]]
    return [a[u : v + 1] for u, v in zip([0] + k, k + [len(a) - 1]) if v > u]


def opened(cells, half=1.6, nose=1.5):
    R = Road(cells)
    ways, nodes = osm.osm()
    gone = []
    for w in ways.values():
        t = w["tags"]
        island = t.get("footway") == "traffic_island"
        if not island and (
            "crossing" not in (t.get("footway"), t.get("path"), t.get("cycleway"))
            or t.get("crossing:markings") in PLAIN
            or t.get("crossing") == "unmarked"
        ):
            continue
        for a in legs(xy(w)):
            if island:
                a = np.r_[[a[0] - unit(a[1] - a[0]) * 2.5], a, [a[-1] + unit(a[-1] - a[-2]) * 2.5]]
            l = shapely.LineString(a)
            if l.length < 6:
                continue
            near = [R.walk[k] for k in R.wt.query(l, predicate="dwithin", distance=25.0)]
            if not near:
                continue
            for M in parts(shapely.unary_union([q.buffer(0.02) for q in near])):
                on = parts2(l.intersection(M))
                if (
                    len(on) != 1
                    or not 0.4 < on[0].length < 9
                    or min(M.distance(shapely.Point(p)) for p in (a[0], a[-1])) < (0.05 if island else 1.2)
                ):
                    continue
                strip = l.buffer(half, cap_style="flat").intersection(M)
                rest = sorted(parts(M.difference(strip)), key=lambda q: -q.area)
                gone.append(shapely.unary_union([strip, *(q for q in rest[1:] if q.area < nose)]))
    return carved(cells, gone), gone


def carved(cells, gone):
    T = shapely.STRtree(gone)
    out = {}
    for (i, j), v in cells.items():
        k = T.query(
            shapely.box(i * CELL - 14, j * CELL - 14, (i + 1) * CELL + 14, (j + 1) * CELL + 14), predicate="intersects"
        )
        if len(k):
            cut = shapely.unary_union([gone[q] for q in k]).intersection(
                shapely.box(i * CELL - 14, j * CELL - 14, (i + 1) * CELL + 14, (j + 1) * CELL + 14)
            )
            r, r2, w = (shapely.from_wkb(q) for q in v)
            v = tuple(
                shapely.to_wkb(q)
                for q in (r.union(cut.buffer(0.05)), r2.union(cut.buffer(0.05)), w.difference(cut.buffer(0.05)))
            )
        out[i, j] = v
    return out


def filled(N, cells, known=None):
    gone = []
    for p, _, _, mid, wide, run in between(N, known):
        a, b = (along(p, mid + e * (wide / 2 + 0.15), p["s"][run[0]], p["s"][run[-1]]) for e in (1, -1))
        gone.append(shapely.make_valid(shapely.Polygon(np.r_[a, b[::-1]])))
    return carved(cells, gone), gone


def parts2(g):
    return [q for q in getattr(g, "geoms", [g]) if q.geom_type == "LineString" and q.length > 0.05]


def crossings(R):
    ways, nodes = osm.osm()
    out = []
    used = set()
    for w in ways.values():
        t = w["tags"]
        if "crossing" not in (t.get("footway"), t.get("path"), t.get("cycleway")):
            continue
        used |= set(w["nodes"])
        at = [nodes.get(n, {}) for n in w["nodes"]]
        how = t.get("crossing:markings") or next(
            (n["crossing:markings"] for n in at if n.get("crossing:markings")), None
        )
        kind = t.get("crossing") or next((n["crossing"] for n in at if n.get("crossing")), "")
        whole = [
            R.inside(shapely.LineString(np.r_[[a[0] - unit(a[1] - a[0]) * 3], a, [a[-1] + unit(a[-1] - a[-2]) * 3]]))
            for a in legs(xy(w))
            if np.hypot(*(a[-1] - a[0])) > 1.5
        ]
        for q in [q for on in whole for q in getattr(on, "geoms", [on])]:
            if q.geom_type != "LineString" or not 2.4 < q.length < 48:
                continue
            c = np.array(q.coords)[[0, -1]]
            paint = (
                "none"
                if how in PLAIN or kind == "unmarked"
                else "bars"
                if how in ("zebra", "ladder", "ladder:skewed", "ladder:paired")
                else "lines"
                if how or kind in ("traffic_signals", "marked", "uncontrolled", "zebra")
                else "none"
            )
            out.append(
                {
                    "id": len(out),
                    "osm": [w["id"]],
                    "line": c,
                    "wide": 3.0,
                    "paint": paint,
                    "control": "signals" if kind == "traffic_signals" else "none" if paint == "none" else "marked",
                    "bike": t.get("cycleway") == "crossing",
                    "node": None,
                    "edge": None,
                    "lands": [R.lands(c[0]), R.lands(c[1])],
                }
            )
    return out, used


def bound(N, C):
    P, E = N["spines"], N["edges"]
    big = [k for k, p in enumerate(P) if E[p["run"][0][0]]["class"] != "service"]
    T = shapely.STRtree([shapely.LineString(P[k]["at"]) for k in big])
    ends = collections.defaultdict(list)
    for (i, k), (n, s, d, node) in N["at"].items():
        if (i, k) in N["trims"]:
            ends[n].append((s, d, i, k, node))
    N["ends"] = ends
    hits = collections.defaultdict(list)

    def nearest(n, s, most):
        best = None
        for s0, d, i, k, node in ends[n]:
            far = (s - s0) * d
            if -1 < far < most and (best is None or far < best[0]):
                best = (far, i, k, node)
        return best

    for c in C:
        l = shapely.LineString(c["line"])
        for q in T.query(l, predicate="intersects"):
            n = big[q]
            p = P[n]
            m = l.intersection(shapely.LineString(p["at"]))
            m = m if m.geom_type == "Point" else m.centroid
            s = float(
                np.interp(
                    shapely.LineString(p["at"]).project(m),
                    np.r_[0, np.cumsum(np.hypot(*np.diff(p["at"], axis=0).T))],
                    p["s"],
                )
            )
            got = nearest(n, s, 34)
            j = int(np.argmin(abs(p["s"] - s)))
            c["edge"] = int(p["edge"][j])
            c.setdefault("on", []).append((n, s))
            if got:
                c["node"] = int(N["head"][got[3]])
                skew = abs(np.dot(unit(c["line"][1] - c["line"][0]), unit(np.gradient(p["at"], axis=0)[j])))
                hits[got[1], got[2]].append((got[0], got[0] + (c["wide"] / 2 + l.length / 2 * skew * 0.5), c))
    return hits, nearest, T, big


def halts(N, hits, nearest, T, big):
    ways, nodes = osm.osm()
    P = N["spines"]
    place = {}
    control = {n: "none" for n in N["members"]}
    near = collections.defaultdict(list)
    for w in ways.values():
        if osm.drivable(w["tags"]):
            for n, g in zip(w["nodes"], w["geometry"]):
                if nodes.get(n, {}).get("highway") in ("traffic_signals", "stop", "give_way"):
                    place[n] = (g["lon"], g["lat"])
    if place:
        at = np.array(local(list(place.values())))
        for (n, _), a in zip(place.items(), at):
            q = shapely.Point(a)
            k = T.query_nearest(q, max_distance=2.5)
            if not len(k):
                continue
            r = big[k[0]]
            p = P[r]
            l = shapely.LineString(p["at"])
            s = float(np.interp(l.project(q), np.r_[0, np.cumsum(np.hypot(*np.diff(p["at"], axis=0).T))], p["s"]))
            got = nearest(r, s, 34)
            if got:
                near[got[1], got[2]].append((got[0], nodes[n]["highway"], nodes[n].get("stop")))
    for c, ms in N["members"].items():
        arms = [(i, k) for m in ms for i, k in N["arms"][m] if (i, k) in N["trims"]]
        tags = {nodes.get(o, {}).get("highway") for m in ms for o in N["nodes"][m]["osm"]}
        seen = [q for a in arms for q in near[a]]
        signal = (
            any(N["nodes"][m]["control"] == "Signalled" for m in ms)
            or "traffic_signals" in tags
            or any(q[1] == "traffic_signals" for q in seen)
            or any(h[2]["control"] == "signals" and h[0] < N["trims"][a] + 8 for a in arms for h in hits[a])
        )
        control[c] = (
            "signals"
            if signal
            else "stop"
            if "stop" in tags or any(q[1] == "stop" for q in seen)
            else "yield"
            if any(q[1] == "give_way" for q in seen)
            else "none"
        )
    out = {}
    for (i, k), cut in N["trims"].items():
        n, s, d, node = N["at"][i, k]
        c = control[N["head"][node]]
        mine = near[i, k]
        outer = max([h[1] for h in hits[i, k] if h[0] < cut + 14], default=0)
        stop = (
            c == "signals"
            or any(q[1] == "stop" for q in mine)
            or c == "stop"
            and any(q[2] == "all" for a in [(i, k)] for q in near[a])
        )
        clear = max(cut, outer + 0.7 if outer else 0)
        post = [q[0] for q in mine if clear - 2 < q[0] < clear + 9]
        halt = max(clear, min(post)) if post else clear + (0.4 if outer else 0)
        out[i, k] = (clear, halt if stop else None)
    return control, out


def across(p, off1, off2, s):
    i = lambda v: float(np.interp(s, p["s"], v))
    a, n = np.array([i(p["at"][:, 0]), i(p["at"][:, 1])]), np.array([i(p["normal"][:, 0]), i(p["normal"][:, 1])])
    return np.array([a + n * i(off1), a + n * i(off2)])


def minus(a, b, holes):
    out = [(a, b)]
    for x, y in holes:
        out = [q for u, v in out for q in ((u, min(v, x)), (max(u, y), v)) if q[1] - q[0] > 0.8]
    return out


def paint(N, cut):
    P, E = N["spines"], N["edges"]
    out = []
    place = lambda p, s: int(p["place"][int(np.argmin(abs(p["s"] - s)))])

    def put(kind, wide, pts, s=0.0, say=0, high=0):
        if high != 2 and len(pts) > 1:
            out.append((kind, wide, np.asarray(pts, float), float(s), say, high))

    def run(p, kind, wide, off, a, b):
        k = np.r_[True, np.diff(p["place"]) != 0]
        marks = [a] + [float(s) for s in p["s"][k] if a < s < b] + [b]
        for u, v in zip(marks, marks[1:]):
            if v - u > 0.8:
                put(kind, wide, along(p, off, u, v), u, 0, place(p, (u + v) / 2))

    for n, p in enumerate(P):
        first = E[p["run"][0][0]]
        if first["class"] == "service":
            continue
        holes = []
        soon = []
        for s0, d, i, k, node in N["ends"][n]:
            clear, halt = cut[i, k]
            h = halt or clear
            holes.append((s0, s0 + h) if d > 0 else (s0 - h, s0))
            soon.append((s0, d, h, halt is not None, i, k))
        for a, b, w in [(h[0] - 3.2, h[0] + 3.2, 0) for h in p.get("mid", [])]:
            holes.append((a, b))
        for q in p["sections"]:
            e = E[q["run"][0][0]]
            L = q["lanes"]
            O = q["off"]
            cls = rank(e["class"])
            plain = e["tags"].get("lane_markings") == "no"
            go = [l["kind"] in DRIVE for l in L]
            many = sum(go)
            ways = {l["way"] for l, g in zip(L, go) if g}
            for a, b in minus(q["from"], q["to"], holes):
                if plain:
                    break
                for j in range(1, len(L)):
                    x, y = L[j - 1], L[j]
                    if not (go[j - 1] and go[j]):
                        continue
                    if x["way"] != y["way"]:
                        if cls >= 3 and many >= 4:
                            run(p, YELLOW, 0.11, O[j] + 0.14, a, b)
                            run(p, YELLOW, 0.11, O[j] - 0.14, a, b)
                        elif cls >= 2 or many >= 3:
                            run(p, YELLOW, 0.12, O[j], a, b)
                    else:
                        firm = [
                            (s0 + h, s0 + h + (20 if x.get("turns") != y.get("turns") or cls >= 3 else 12))
                            if d > 0
                            else (s0 - h - (20 if x.get("turns") != y.get("turns") or cls >= 3 else 12), s0 - h)
                            for s0, d, h, halt, i, k in soon
                            if halt and (x["way"] == -1) == (d > 0)
                        ]
                        for u, v in minus(a, b, firm):
                            run(p, DASH, 0.12, O[j], u, v)
                        for u, v in firm:
                            if min(b, v) - max(a, u) > 1:
                                run(p, WHITE, 0.12, O[j], max(a, u), min(b, v))
                if cls >= 5:
                    run(p, WHITE, 0.14, O[-1] + 0.35, a, b)
                    run(p, YELLOW if len(ways) == 1 else WHITE, 0.14, O[0] - 0.35, a, b)
            for s0, d, h, halt, i, k in soon:
                s = s0 + h if d > 0 else s0 - h
                if not halt or not q["from"] <= s <= q["to"]:
                    continue
                into = [j for j, l in enumerate(L) if (l["kind"] in DRIVE or l["kind"] == "bike") and l["way"] == -d]
                if into:
                    put(
                        STOP, 0.5, across(p, O[min(into)] - 0.1, O[max(into) + 1] + 0.1, s + d * 0.3), 0, 0, place(p, s)
                    )
                for j in into:
                    say = sum(TURNS[t] for t in L[j].get("turns", []))
                    if say and L[j]["kind"] != "bike":
                        for back in (5.0, 24.0):
                            u = s + d * (back + 3.6)
                            v = s + d * back
                            mid = (O[j] + O[j + 1]) / 2
                            if q["from"] <= min(u, v) and max(u, v) <= q["to"]:
                                a1, b1 = across(p, mid, mid, u)[0], across(p, mid, mid, v)[0]
                                put(ARROW, 1.9, [a1, b1], 0, say, place(p, v))
    return out


def medians():
    return shapely.STRtree(survey())


def facing(N, known=None, reach=17.0, touch=1.0, strip=2.0):
    P = N["spines"]
    rows = []
    out = [np.full((4, len(p["s"])), np.nan) for p in P]
    for n, p in enumerate(P):
        if rank(N["edges"][p["run"][0][0]]["class"]) >= 6:
            continue
        for q in p["sections"]:
            go = [k for k, l in enumerate(q["lanes"]) if l["kind"] in (*DRIVE, "bike") and l["way"]]
            ways = {q["lanes"][k]["way"] for k in go}
            if len(ways) != 1:
                continue
            u = np.flatnonzero((p["s"] >= q["from"]) & (p["s"] <= q["to"]) & (p["place"] != 2))
            f = ways.pop()
            nr = p["normal"][u]
            rows.append(
                np.c_[
                    p["at"][u],
                    np.c_[nr[:, 1], -nr[:, 0]] * f,
                    nr,
                    q["off"][go[0]][u],
                    -q["off"][go[-1] + 1][u],
                    p["place"][u],
                    np.full(len(u), n),
                    u,
                    p["kerb"][0][u],
                    p["kerb"][1][u],
                ]
            )
    if not rows:
        return out
    V = np.concatenate(rows)
    A, T, H, L, R, K, W, J = (
        V[:, :2],
        V[:, 2:4],
        V[:, 4:6],
        V[:, 6],
        V[:, 7],
        V[:, 8],
        V[:, 9].astype(int),
        V[:, 10].astype(int),
    )
    far, who = cKDTree(A).query(A, k=min(24, len(A)), distance_upper_bound=reach)
    i, c = np.nonzero(np.isfinite(far))
    j = who[i, c]
    ok = (W[i] < W[j]) & (K[i] == K[j]) & ((T[i] * T[j]).sum(1) < -0.94) & (abs(((A[j] - A[i]) * T[i]).sum(1)) < 1.6)
    i, j = i[ok], j[ok]
    d = ((A[j] - A[i]) * H[i]).sum(1)
    back = ((A[i] - A[j]) * H[j]).sum(1)
    mine = np.where(d > 0, L[i], R[i])
    gap = abs(d) - mine - np.where(back > 0, L[j], R[j])
    side = lambda k, v, c: np.where(v > 0, V[k, c], V[k, c + 1])
    wall = side(i, d, 11)
    bare = abs(d) - wall - side(j, back, 11)
    hit = np.flatnonzero((gap > -0.6) & ((gap < touch) | (bare < strip)))
    if known is not None and len(hit):
        hit = np.setdiff1d(
            hit,
            hit[
                np.unique(
                    known.query(shapely.linestrings(np.stack([A[i[hit]], A[j[hit]]], 1)), predicate="intersects")[0]
                )
            ],
        )
    for a, b, g, m, h, k in zip(i[hit], d[hit], gap[hit], mine[hit], bare[hit], wall[hit]):
        out[W[a]][:, J[a]] = np.sign(b) * (m + g / 2), max(g, 0.0), np.sign(b) * (k + h / 2), max(h, 0.0)
    return out


def between(N, known=None):
    out = []
    for p, V in zip(N["spines"], facing(N, known)):
        if N["edges"][p["run"][0][0]]["class"] == "service":
            continue
        k = np.flatnonzero(np.isfinite(V[0]))
        for run in np.split(k, np.flatnonzero((np.diff(k) > 3) | (np.diff(p["place"][k]) != 0)) + 1) if len(k) else []:
            if len(run) > 3:
                out.append(
                    (
                        p,
                        *(
                            gaussian_filter1d(np.interp(np.arange(V.shape[1]), run, v[run]), 4.0, mode="nearest")
                            for v in V
                        ),
                        run,
                    )
                )
    return out


def middles(N, cut, inside=lambda l: l, known=None):
    out = []
    name = {id(p): n for n, p in enumerate(N["spines"])}
    for p, o, gap, _, _, run in between(N, known):
        holes = [
            (s0, s0 + (cut[i, e][1] or cut[i, e][0])) if d > 0 else (s0 - (cut[i, e][1] or cut[i, e][0]), s0)
            for s0, d, i, e, _ in N["ends"][name[id(p)]]
        ] + [(h[0] - 3.2, h[0] + 3.2) for h in p.get("mid", [])]
        for off in (
            [o] if gap[run].max() < 1.2 else [o + np.maximum(0.14, gap / 2 - 0.1), o - np.maximum(0.14, gap / 2 - 0.1)]
        ):
            for a, b in minus(p["s"][run[0]], p["s"][run[-1]], holes):
                for l in parts_of(inside(shapely.LineString(along(p, off, a, b)))):
                    out.append((YELLOW, 0.12, np.asarray(l.coords), float(a), 0, int(p["place"][run[0]])))
    return out


def parts_of(l):
    return [q for q in getattr(l, "geoms", [l]) if q.geom_type == "LineString" and q.length > 2]


def zebras(C):
    return [
        (BARS if c["paint"] == "bars" else PAIR, c["wide"], c["line"], 0.0, 0, 0)
        for c in C
        if c["paint"] != "none" and not c["bike"]
    ]


def built(N, cells, gaps=()):
    R = Road(cells, gaps)
    C, used = crossings(R)
    hits, nearest, T, big = bound(N, C)
    for c in C:
        for n, s in c.pop("on", []):
            N["spines"][n].setdefault("mid", []).append((s,))
    control, cut = halts(N, hits, nearest, T, big)
    return C, control, cut, paint(N, cut) + middles(N, cut, R.inside, medians()) + zebras(C)
