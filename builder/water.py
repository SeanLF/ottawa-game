import functools
import json
import os
from types import SimpleNamespace as Bag

import numpy as np
import shapely
import shapely.ops
from scipy.ndimage import binary_propagation, distance_transform_edt, gaussian_filter1d, label, median_filter

from bridges import feet as cover
from bridges import sample
from home import HERE
from land import CELL, local, world
from shapes import fill

REACH = 2500
RULES = json.loads((HERE / "water.json").read_text())
INNER, FILE = "cache/water14.json", "cache/water15.json"
LOCK, CANAL, CUT = 0, 1, 2
DRY = 2.0


def stand(walls, river, full=RULES["full"], same=RULES["same"]):
    z = [w - full for w in walls]
    for k in range(len(z) - 2, -1, -1):
        if z[k + 1] - (walls[k] - full) < same:
            z[k] = (z[k + 1] + (walls[k - 1] - full if k else river)) / 2
    return z


def flight(f):
    a, b = np.array(f["from"], float), np.array(f["to"], float)
    u = (b - a) / np.hypot(*(b - a))
    v = np.array([-u[1], u[0]])
    a = a + v * f["side"]
    gates = [f["first"] + f["step"] * k for k in range(f["chambers"] + 1)]
    walk = np.arange(*f["walk"], 0.5) + 0.0
    walls = []
    for g in gates[:-1]:
        d = np.arange(g + 6, g + f["step"] - 12)
        walls.append(
            float(
                np.median(
                    [
                        np.median(sample((a + u * d[:, None] + v * (s * walk)[:, None, None]).reshape(-1, 2))[0])
                        for s in (-1, 1)
                    ]
                )
            )
        )
    return Bag(a=a, u=u, v=v, half=f["wide"] / 2, gates=gates, walls=walls, at=lambda d, o: a + u * d + v * o)


def mitre(f, d):
    h = f.half
    return [tuple(f.at(d, -h)), tuple(f.at(d + h * 0.34, 0)), tuple(f.at(d, h))]


def flights():
    return [flight(f) for f in RULES["flights"]]


def canals(kind="canal"):
    out = []
    for e in json.loads((HERE / "cache/ov_water.geojson").read_text())["features"]:
        if e["geometry"]["type"] == "LineString" and e["properties"].get("subtype") == kind:
            l = shapely.LineString(local(e["geometry"]["coordinates"])).intersection(
                shapely.box(-REACH, -REACH, REACH, REACH)
            )
            out += [k for k in getattr(l, "geoms", [l]) if k.geom_type == "LineString" and k.length > 1]
    return shapely.MultiLineString(out)


def drops(whole, lines, decks, known, least=1.1, side=18):
    out = []
    m = shapely.line_merge(lines)
    for l in getattr(m, "geoms", [m]):
        if l.length < 20:
            continue
        d = np.arange(0, l.length, 1.0)
        p = np.array([l.interpolate(v).coords[0] for v in d])
        g = sample(p)[0]
        bad = shapely.contains_xy(decks, *p.T) | ~shapely.contains_xy(whole, *p.T) | shapely.contains_xy(known, *p.T)
        ok = np.flatnonzero(~bad)
        if len(ok) < 12:
            continue
        q = g[ok]
        jump = np.array(
            [
                np.median(q[max(0, i - 9) : i - 1]) - np.median(q[i + 2 : i + 10]) if 4 <= i < len(ok) - 4 else 0.0
                for i in range(len(ok))
            ]
        )
        while abs(jump[i := int(np.argmax(np.abs(jump)))]) >= least:
            k = ok[i]
            u = p[min(len(p) - 1, k + 3)] - p[max(0, k - 3)]
            u = u / np.hypot(*u)
            hi, lo = np.median(q[max(0, i - 9) : i - 1]), np.median(q[i + 2 : i + 10])
            if hi < lo:
                hi, lo, u = lo, hi, -u
            out.append([*p[k], *u, float(hi), float(lo), side])
            jump[np.abs(np.arange(len(ok)) - i) < 14] = 0
    return out


def odd(z, level, size, rule=RULES["odd"]):
    known = np.isfinite(z)
    if known.sum() < 9:
        return np.zeros(z.shape, bool)
    calm = np.where(known, z, level)
    off = np.abs(median_filter(calm, 3, mode="nearest") - level)
    off[~known] = 0
    far = binary_propagation(off > rule["far"], mask=off > rule["same"])
    names, n = label(far, np.ones((3, 3)))
    many = np.bincount(names.ravel(), minlength=n + 1) * size * size >= rule["least"]
    many[0] = False
    return many[names][tuple(distance_transform_edt(~known, return_indices=True)[1])]


def split(q, level, decks, size=RULES["odd"]["grid"]):
    x1, y1, x2, y2 = q.bounds
    X, Y = np.meshgrid(np.arange(x1 + size / 2, x2 + size / 2, size), np.arange(y1 + size / 2, y2 + size / 2, size))
    p = np.c_[X.ravel(), Y.ravel()]
    c = q.buffer(-2.5)
    on = shapely.contains_xy(c, *p.T) & ~shapely.contains_xy(decks, *p.T)
    z = np.full(len(p), np.nan)
    z[on] = sample(p[on])[0]
    m = odd(z.reshape(X.shape), level, size).ravel()
    if not m.any():
        return [q], []
    h = size / 2
    out = shapely.union_all(shapely.box(*(p[m] - h).T, *(p[m] + h).T)).intersection(q)
    each = lambda g: [
        k for k in shapely.get_parts(shapely.set_precision(g, 0.01)) if k.geom_type == "Polygon" and k.area > 0
    ]
    same = each(q.difference(out))
    scrap = [k for k in same if k.area < RULES["odd"]["least"]]
    return [k for k in same if k.area >= RULES["odd"]["least"]], each(shapely.union_all([out, *scrap]))


def make():
    W = world()[4]
    B, G, GT = cover()
    decks = shapely.unary_union([g.buffer(1) for g in G])
    shapely.prepare(decks)
    lines = canals()
    whole = shapely.unary_union([w.buffer(0.05) for w in W]).intersection(shapely.box(-REACH, -REACH, REACH, REACH))
    F = flights()
    known = shapely.unary_union(
        [
            shapely.LineString([f.at(f.gates[0] - 3, 0), f.at(f.gates[-1] + 12, 0)]).buffer(16, cap_style="flat")
            for f in F
        ]
    )
    cuts, weirs = [], []
    for f in F:
        lane = lambda a, b, h: shapely.LineString([f.at(a, 0), f.at(b, 0)]).buffer(h, cap_style="flat")
        whole = whole.difference(lane(f.gates[0] - 0.5, f.gates[-1] + 9, 14)).union(
            lane(f.gates[0] - 1.5, f.gates[-1] + 10, f.half)
        )
        cuts += [shapely.LineString(mitre(f, d)).buffer(0.2, cap_style="square", join_style="mitre") for d in f.gates]
    fall = RULES["fall"]
    for x, y, ux, uy, hi, lo, h in drops(whole, lines, decks, known) + drops(
        whole, canals("river"), decks, known, fall["least"], fall["side"]
    ):
        c = shapely.LineString([(x - uy * h, y + ux * h), (x + uy * h, y - ux * h)]).intersection(whole)
        c = min(getattr(c, "geoms", [c]), key=lambda s: s.distance(shapely.Point(x, y)))
        if c.geom_type == "LineString" and c.length > 3 and all(np.hypot(x - w[8], y - w[9]) > 14 for w in weirs):
            a, b = c.coords[0], c.coords[-1]
            cuts.append(shapely.LineString([a, b]).buffer(0.2, cap_style="square"))
            weirs.append([*a, *b, -ux, -uy, round(hi, 2), round(lo, 2), x, y])
    rest = whole.difference(shapely.unary_union(cuts))
    pieces = []
    stand(F[0].walls, 0.0)[-1] if F else None
    zone = lines.buffer(RULES["wall"]["reach"])
    todo = [(q, True) for q in getattr(rest, "geoms", [rest]) if q.area >= 4]
    for q, first in todo:
        x1, y1, x2, y2 = q.bounds
        s = max(1.0, (q.area / 900) ** 0.5)
        g = np.stack(np.meshgrid(np.arange(x1 + s / 2, x2, s), np.arange(y1 + s / 2, y2, s)), -1).reshape(-1, 2)
        c = q.buffer(-1.2)
        c = c if c.area > 2 else q
        g = g[shapely.contains_xy(c, *g.T)]
        free = g[~shapely.contains_xy(decks, *g.T)] if len(g) else g
        level = None
        near = q.intersection(zone).area > q.area / 2
        if len(free) > 2:
            z = sample(free)[0]
            lo, md, hi = np.percentile(z, [20, 40, 75])
            if hi - lo < (0.7 if first else 0.3) or first and q.area < 30000 and hi - lo < 2 or near and q.area > 5000:
                level = round(float(md), 2)
        elif len(g):
            level = "near"
        same, other = (
            split(q, level, decks) if first and not near and isinstance(level, float) and q.area > 20000 else ([q], [])
        )
        pieces += [[k, level] for k in same]
        todo += [(k, False) for k in other]
    for f in F:
        first = next(k for k, (q, _) in enumerate(pieces) if q.intersects(shapely.Point(f.at(f.gates[0] - 1, 0))))
        river = pieces[first][1]
        z = stand(f.walls, river)
        f.river = river
        for k, l in enumerate(z):
            next(p for p in pieces if p[0].contains(shapely.Point(f.at(f.gates[k] + f.gates[1] / 2, 0))))[1] = round(
                l, 2
            )
        next(p for p in pieces if p[0].contains(shapely.Point(f.at(f.gates[-1] + 5, 0))))[1] = round(z[-1], 2)
    d = json.dumps(
        {
            "pieces": [[shapely.to_wkt(q, rounding_precision=2), l] for q, l in pieces],
            "weirs": [w[:8] for w in weirs],
            "lines": shapely.to_wkt(lines, rounding_precision=1),
        }
    )
    k = HERE / f"cache/tmp_water_{os.getpid()}"
    k.write_text(d)
    os.replace(k, HERE / INNER)


@functools.lru_cache(1)
def water():
    if not (HERE / FILE).exists():
        raise SystemExit(
            f"{FILE} is missing: water.make() writes {INNER}, then node src/place/nature/water/bake-reach.ts in the page carries it on past the last block"
        )
    d = json.loads((HERE / FILE).read_text())
    Q = [shapely.from_wkt(p) for p, _ in d["pieces"]]
    V = [v for _, v in d["pieces"]]
    flat = [k for k, v in enumerate(V) if isinstance(v, float)]
    for k, v in enumerate(V):
        if v == "near":
            V[k] = V[min(flat, key=lambda o: Q[o].distance(Q[k]))]
    whole = shapely.unary_union(Q).buffer(0.3, join_style="mitre").buffer(-0.3, join_style="mitre")
    canal = shapely.from_wkt(d["lines"]).buffer(RULES["wall"]["reach"])
    shapely.prepare(whole)
    shapely.prepare(canal)
    F = flights()
    rooms = shapely.unary_union(
        [
            shapely.LineString([f.at(f.gates[0] - 2, 0), f.at(f.gates[-1] + 1, 0)]).buffer(f.half + 1, cap_style="flat")
            for f in F
        ]
    )
    shapely.prepare(rooms)
    return Bag(
        Q=Q,
        V=V,
        tree=shapely.STRtree(Q),
        whole=whole,
        canal=canal,
        flights=F,
        rooms=rooms,
        weirs=d["weirs"],
        lines=shapely.line_merge(shapely.from_wkt(d["lines"])),
    )


def level(p):
    p = np.asarray(p, float).reshape(-1, 2)
    w = water()
    z = np.full(len(p), np.nan)
    if not len(p):
        return z
    i, k = w.tree.query(shapely.points(p), predicate="dwithin", distance=0.6)
    rough = []
    for a, b in zip(i, k):
        if w.V[b] is not None:
            z[a] = w.V[b] if np.isnan(z[a]) else min(z[a], w.V[b])
        elif np.isnan(z[a]):
            rough.append(a)
    if rough:
        rough = np.unique(rough)
        o = np.array([(a, b) for a in (-6, -3, 0, 3, 6) for b in (-6, -3, 0, 3, 6)])
        q = (p[rough][:, None] + o).reshape(-1, 2)
        z[rough] = np.percentile(sample(q)[0].reshape(len(rough), -1), 30, axis=1)
    return z


def near(box):
    w = water()
    return [w.Q[k] for k in w.tree.query(box, predicate="intersects")]


def inside(x0, y0, n):
    if not near(shapely.box(x0, y0, x0 + n, y0 + n)):
        return np.zeros((n, n), bool)
    yy, xx = np.mgrid[0:n, 0:n]
    return shapely.contains_xy(water().whole, xx.ravel() + x0 + 0.5, yy.ravel() + y0 + 0.5).reshape(n, n)


def mask(cell, reach=7.9):
    n = CELL * 2
    x0, y0 = cell.bounds[:2]
    box = cell.buffer(9)
    local_ = [q.intersection(box) for q in near(box)]
    if not local_:
        return np.zeros((n, n), np.uint8)
    yy, xx = np.mgrid[0:n, 0:n]
    p = np.c_[xx.ravel() / 2 + x0 + 0.25, yy.ravel() / 2 + y0 + 0.25]
    w = water()
    wet = shapely.contains_xy(w.whole, *p.T)
    rim_ = w.whole.intersection(box).boundary.difference(box.boundary.buffer(0.1))
    far = np.full(len(p), reach)
    band = shapely.contains_xy(rim_.buffer(reach), *p.T) if not rim_.is_empty else np.zeros(len(p), bool)
    parts = [g for g in getattr(rim_, "geoms", [rim_]) if not g.is_empty]
    if band.any():
        T = shapely.STRtree(
            [
                shapely.LineString(c)
                for g in parts
                for c in np.lib.stride_tricks.sliding_window_view(np.array(g.coords), 2, axis=0).transpose(0, 2, 1)
            ]
        )
        P = shapely.points(p[band])
        i, k = T.query_nearest(P, all_matches=False)
        d = np.zeros(len(P))
        d[i] = shapely.distance(P[i], T.geometries[k])
        far[band] = d
    far = np.where(wet, far, -far)
    A, E = edges()
    far = far - RULES["bed"]["under"]
    if len(A) and band.any():
        i, e = E.query_nearest(P, max_distance=3.0, all_matches=False)
        i = i[beyond(A[e], p[band][i]) < 0.5]
        q = np.flatnonzero(band)[i]
        far[q] += RULES["bed"]["under"] + RULES["wall"]["under"]
        far[q] = np.where(far[q] > 0, far[q], far[q] - RULES["wall"]["dry"])
    return np.clip(128 + far * 16, 0, 255).reshape(n, n).astype(np.uint8)


def outward(c):
    d = np.diff(c, axis=0)
    d /= np.hypot(*d.T)[:, None] + 1e-9
    n = np.c_[d[:, 1], -d[:, 0]]
    m = np.vstack([n[:1], n[:-1] + n[1:], n[-1:]])
    m /= np.hypot(*m.T)[:, None] + 1e-9
    e = np.vstack([n, n[-1:]])
    return m / np.maximum(0.5, (m * e).sum(1))[:, None]


def heights_of(c, n, lev, sort):
    w = water()
    r = RULES["wall"]
    _, G, GT = cover()
    hid = np.zeros(len(c), bool)
    hid[np.unique(GT.query(shapely.points(c + n * 2), predicate="dwithin", distance=3.0)[0])] = True
    if sort == LOCK:
        f = min(w.flights, key=lambda f: abs((c[0] - f.a) @ f.v))
        d = (c - f.a) @ f.u
        k = np.clip(((d.mean() - f.gates[0]) // (f.gates[1] - f.gates[0])).astype(int), 0, len(f.walls) - 1)
        return ramp(f, c + n * 0.5, np.full(len(c), f.walls[k]))
    g = np.median([sample(c + n * o)[0] for o in (1.8, 2.6, 3.4)], axis=0)
    ok = ~hid
    if not ok.any():
        return lev + r["least"] + 0.2
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
    z = np.interp(s, s[ok], g[ok])
    return np.clip(
        gaussian_filter1d(z, 4, mode="nearest"), lev + r["least"], lev + (r["most"] if sort == CANAL else r["quay"])
    )


@functools.lru_cache(1)
def runs():
    w = water()
    out = []
    w.flights[0] if w.flights else None
    for q, v in zip(w.Q, w.V):
        for hole, ring in enumerate((q.exterior, *q.interiors)):
            if not ring.intersects(w.canal):
                continue
            c = np.array(shapely.segmentize(ring.simplify(0.12), RULES["node"]).coords)[:-1]
            if not shapely.LinearRing(c).is_ccw:
                c = c[::-1]
            if hole:
                c = c[::-1]
            e = np.roll(c, -1, 0)
            m = (c + e) / 2
            d = e - c
            l = np.hypot(*d.T)
            n = np.c_[d[:, 1], -d[:, 0]] / np.maximum(l, 1e-6)[:, None]
            ok = (
                shapely.contains_xy(w.canal, *m.T)
                & ~shapely.contains_xy(w.whole, *(m + n * 0.75).T)
                & (np.abs(m) < REACH - 1).all(1)
            )
            room = shapely.contains_xy(w.rooms, *m.T)
            mark = np.where(ok, 1 + room, 0)
            if not ok.any():
                continue
            at = np.flatnonzero(mark != np.roll(mark, 1))
            start = at[0] if len(at) else 0
            order = np.roll(np.arange(len(c)), -start)
            part = [order[:1]]
            for a, b in zip(order[:-1], order[1:]):
                part[-1] = np.r_[part[-1], b] if mark[a] == mark[b] else part[-1]
                part += [np.array([b])] if mark[a] != mark[b] else []
            for p in part:
                if not mark[p[0]]:
                    continue
                k = np.vstack([c[p], e[p[-1]]])
                if mark[p[0]] == 2:
                    k = broken(k, w.flights)
                if np.hypot(*np.diff(k, axis=0).T).sum() < 1:
                    continue
                sort = (
                    LOCK
                    if mark[p[0]] == 2
                    else CANAL
                    if v is not None
                    and abs(
                        v
                        - w.V[
                            int(np.argmax([x.area if w.canal.contains(x.representative_point()) else 0 for x in w.Q]))
                        ]
                    )
                    < 0.1
                    else CUT
                )
                o = outward(k)
                z = np.full(len(k), v) if v is not None else np.nan_to_num(level(k), nan=40.0)
                t = heights_of(k, o, z, sort)
                s = np.r_[0, np.cumsum(np.hypot(*np.diff(k, axis=0).T))]
                out.append(Bag(at=k, out=o, top=t, level=z, s=s, sort=sort, closed=len(at) == 0))
    return out


@functools.lru_cache(1)
def edges():
    A = []
    for r in runs():
        n = len(r.at) - 1
        open_ = not r.closed
        A.append(
            np.c_[
                r.at[:-1],
                r.at[1:],
                r.top[:-1],
                r.top[1:],
                r.level[:-1],
                r.level[1:],
                open_ * (np.arange(n) == 0),
                open_ * (np.arange(n) == n - 1),
            ]
        )
    A = np.vstack(A) if A else np.zeros((0, 10))
    return A, shapely.STRtree(shapely.linestrings(A[:, :4].reshape(-1, 2, 2)))


def beyond(edge, p):
    a, d = edge[:, :2], edge[:, 2:4] - edge[:, :2]
    long = np.maximum(np.hypot(*d.T), 1e-6)
    at = ((p - a) * d).sum(1) / long
    return np.where(edge[:, 8] > 0, np.maximum(-at, 0), 0) + np.where(edge[:, 9] > 0, np.maximum(at - long, 0), 0)


def held(far, past, rule=RULES["wall"]):
    return (far < rule["blend"]) & (far > -rule["into"]) & (past < 0.5)


def broken(k, flights):
    line = shapely.LineString(k)
    s = [line.project(shapely.Point(q)) for q in k]
    for f in flights:
        for g in f.gates[1:-1]:
            for d in (g - RULES["steps"]["long"] - RULES["steps"]["ends"], g - RULES["steps"]["ends"]):
                for o in (-f.half, f.half):
                    q = shapely.Point(f.at(d, o))
                    if line.distance(q) < 0.3:
                        s.append(line.project(q))
    s = np.unique(np.round(s, 2))
    return shapely.get_coordinates(line.interpolate(s[np.r_[True, np.diff(s) > 0.15]]))


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ramp(f, p, z):
    d, o = (p - f.a) @ f.u, np.abs((p - f.a) @ f.v)
    long, ends = RULES["steps"]["long"], RULES["steps"]["ends"]
    for k, g in enumerate(f.gates[1:-1]):
        low, high = f.walls[k], f.walls[k + 1]
        t = np.clip((d - (g - long - ends)) / long, 0, 1)
        on = (d > g - long - ends) & (d < g + 1) & (o > f.half - 1) & (o < f.half + 14)
        z = np.where(on, np.maximum(z, low + (high - low) * t), z)
    return z


def meet(g, x0, y0, pond):
    from scipy.ndimage import distance_transform_edt

    n = g.shape[0]
    box = shapely.box(x0 - 8, y0 - 8, x0 + n + 8, y0 + n + 8)
    w = water()
    out = g.copy()
    hit = near(box)
    if not hit:
        return out
    yy, xx = np.mgrid[0:n, 0:n]
    p = np.c_[xx.ravel() + x0 + 0.5, yy.ravel() + y0 + 0.5]
    P = shapely.points(p)
    A, T = edges()
    r, b = RULES["wall"], RULES["bed"]
    z = out.ravel()
    wet = pond.ravel()
    wall = np.zeros(len(p), bool)
    if len(A) and len(T.query(box)):
        i, k = T.query_nearest(P, max_distance=r["blend"] + 8, all_matches=False)
        a, e = A[k, :2], A[k, 2:4] - A[k, :2]
        t = np.clip(((p[i] - a) * e).sum(1) / (e * e).sum(1), 0, 1)
        far = np.hypot(*(a + e * t[:, None] - p[i]).T) * np.where(wet[i], -1, 1)
        high = A[k, 4] * (1 - t) + A[k, 5] * t - r["lip"]
        climb = np.zeros(len(high), bool)
        for f in w.flights:
            up = np.minimum(ramp(f, p[i], high), ramp(f, p[i] - f.u * r["behind"], high))
            climb |= ramp(f, p[i], high) > high + 0.02
            high = up
        climb = distance_transform_edt(~np.isin(np.arange(n * n), i[climb]).reshape(n, n)).ravel()[i] < 3
        high = high - climb * r["stair"]
        past = beyond(A[k], p[i])
        full = (1 - smooth(r["flat"] + climb * 1.6, r["blend"] + climb * 1.2, far)) * (1 - smooth(0, r["past"], past))
        z[i] = np.where(full > 0, high * full + z[i] * (1 - full), z[i])
        wall[i] = held(far, past)
    soft = pond.copy()
    soft[wall.reshape(n, n)] = False
    if soft.any():
        off, at = distance_transform_edt(~soft, return_indices=True)
        deep = distance_transform_edt(pond)
        lev = np.full((n, n), np.nan)
        vv, uu = np.nonzero(soft)
        lev[vv, uu] = level(np.c_[uu + x0 + 0.5, vv + y0 + 0.5])
        bad = soft & np.isnan(lev)
        lev[bad] = g[bad]
        rim = lev[tuple(at)]
        Z = z.reshape(n, n)
        land = ~pond & ~wall.reshape(n, n) & (off < b["blend"] + 1)
        k = smooth(0, b["blend"], off[land])
        Z[land] = (rim[land] - b["shore"]) * (1 - k) + np.maximum(Z[land], rim[land] + 0.3) * k
        Z[soft] = lev[soft] - b["shore"] - np.minimum(b["deepest"], b["slope"] * deep[soft])
    return z.reshape(n, n)


def pool(cell):
    w = water()
    at, tri = [], []
    n = 0
    for k in w.tree.query(cell.buffer(2), predicate="intersects"):
        whole = w.Q[k]
        soft = not whole.representative_point().within(w.canal) or whole.area > 1e6
        q = (whole.buffer(1.6, join_style="mitre") if soft else whole.buffer(0.35, join_style="mitre")).intersection(
            cell
        )
        q = (
            q.difference(
                shapely.unary_union([w.Q[o].buffer(0.1) for o in w.tree.query(q, predicate="intersects") if o != k])
            )
            if not q.is_empty
            else q
        )
        for part in getattr(q, "geoms", [q]):
            if part.geom_type != "Polygon" or part.area < 0.5:
                continue
            v, t = (
                fill(part, 8.0, 16.0 if part.area > 400 else 5.0, 2.0, 3.0)
                if part.area > 60
                else fill(part, 8.0, 50.0, 3.0)
            )
            if not len(t):
                continue
            z = np.full(len(v), w.V[k]) if w.V[k] is not None else level(v)
            z = np.where(np.isnan(z), np.nanmedian(z) if np.isfinite(z).any() else 40, z)
            at.append(np.c_[v, z, sides(whole, v, k)])
            tri.append(t + n)
            n += len(v)
    return np.vstack(at) if at else np.zeros((0, 9)), np.vstack(tri) if tri else np.zeros((0, 3), int)


@functools.lru_cache(1)
def lanes():
    w = water()
    out = []
    step = RULES["lane"]
    for n, l in enumerate(getattr(w.lines, "geoms", [w.lines])):
        s = np.arange(0, l.length, step)
        p = shapely.get_coordinates(shapely.line_interpolate_point(l, s))
        done = np.zeros(len(p), bool)
        for k in w.tree.query(l, predicate="intersects"):
            q = w.Q[k]
            if q.area > 1e6 or q.representative_point().within(w.rooms) or not q.representative_point().within(w.canal):
                continue
            on = np.flatnonzero(shapely.contains_xy(q.buffer(-2), *p.T) & ~done)
            if not len(on):
                continue
            m = sides(q, p[on], k)
            a = m[:, 2]
            lev = np.full(len(on), w.V[k]) if w.V[k] is not None else level(p[on])
            done[on] = True
            out.append(np.c_[np.full(len(on), n), on, p[on], np.cos(a), np.sin(a), np.minimum(m[:, 3:5], 60), lev])
    L = np.vstack(out) if out else np.zeros((0, 9))
    f = w.flights[0]
    return L[np.abs(L[:, 8] - f_level(f, len(f.walls) - 1)) < 0.2]


def lane(cell):
    x0, y0, x1, y1 = cell.bounds
    L = lanes()
    return L[(L[:, 2] >= x0) & (L[:, 2] < x1) & (L[:, 3] >= y0) & (L[:, 3] < y1) & np.isfinite(L[:, 8])]


@functools.lru_cache(64)
def rim(k):
    q = water().Q[k]
    b = q.boundary
    shapely.prepare(q)
    return shapely.STRtree(
        [
            shapely.LineString(c)
            for l in getattr(b, "geoms", [b])
            for c in np.lib.stride_tricks.sliding_window_view(np.array(l.coords), 2, axis=0).transpose(0, 2, 1)
        ]
    )


def sides(q, v, k):
    P = shapely.points(v)
    w = water()
    T = rim(k)
    inside = shapely.contains_xy(q, *v.T)
    i, e = T.query_nearest(P, all_matches=False)
    far = np.zeros(len(v))
    far[i] = shapely.distance(P[i], T.geometries[e])
    far = np.where(inside, far, -far)
    line = w.lines
    sort = 0
    if q.representative_point().within(w.rooms):
        sort = 2
    elif q.representative_point().within(w.canal) and q.area < 1e6:
        sort = 1
    elif q.area < 20000:
        sort = 3
    if sort in (1, 2):
        s = shapely.line_locate_point(line, P)
        a, b = (
            shapely.get_coordinates(shapely.line_interpolate_point(line, np.clip(s + o, 0, line.length)))
            for o in (-4, 4)
        )
        u = b - a
    else:
        x = np.array(q.minimum_rotated_rectangle.exterior.coords)[:3]
        e2 = np.diff(x, axis=0)
        u = np.tile(e2[int(np.argmax(np.hypot(*e2.T)))], (len(v), 1))
    l = np.hypot(*u.T)
    u = np.where(l[:, None] > 1e-3, u / np.maximum(l, 1e-3)[:, None], [1.0, 0.0])
    n = np.c_[-u[:, 1], u[:, 0]]
    reach = []
    for sgn in (1, -1):
        rays = shapely.linestrings(np.stack([v, v + n * sgn * 400], 1))
        i, e = T.query(rays, predicate="intersects")
        d = np.full(len(v), 400.0)
        np.minimum.at(d, i, shapely.distance(P[i], shapely.intersection(rays[i], T.geometries[e])))
        reach.append(np.where(inside, d, 0.05))
    wall = np.zeros(len(v))
    A, E = edges()
    if len(A):
        i, e = E.query_nearest(P, max_distance=40, all_matches=False)
        wall[i] = (A[e, 4] + A[e, 5] - A[e, 6] - A[e, 7]) / 2
    return np.c_[far, np.full(len(v), sort), np.arctan2(u[:, 1], u[:, 0]), reach[0], reach[1], wall]


def features(r):
    if r.sort != CANAL:
        return
    _, G, GT = cover()
    hid = np.zeros(len(r.at), bool)
    hid[np.unique(GT.query(shapely.points(r.at), predicate="dwithin", distance=4.0)[0])] = True
    long = r.s[-1]
    s = 6.0 + (abs(r.at[0, 0]) * 7.3) % 20
    k = int(abs(r.at[0, 1])) % len(RULES["bank"])
    while s < long - 6:
        name, l = RULES["bank"][k % len(RULES["bank"])]
        k += 1
        b = min(s + l, long - 5)
        on = (r.s > s - 1) & (r.s < b + 1)
        if name != "wall" and b - s > 5 and not hid[on].any():
            yield RULES["kinds"].index(name), s, b
        s += l + (2.5 if name != "wall" else 0)


def cut_run(r, a, b):
    s = np.unique(np.r_[a, r.s[(r.s > a + 0.4) & (r.s < b - 0.4)], b])
    f = lambda c: np.interp(s, r.s, c)
    return np.c_[f(r.at[:, 0]), f(r.at[:, 1]), f(r.out[:, 0]), f(r.out[:, 1]), f(r.top), f(r.level), s]


@functools.lru_cache(1)
def pieces():
    out = []
    long = RULES["piece"]
    for r in runs():
        many = max(1, round(r.s[-1] / long))
        cuts = np.linspace(0, r.s[-1], many + 1)
        for k, (a, b) in enumerate(zip(cuts[:-1], cuts[1:])):
            out.append((0, r.sort, cut_run(r, a, b), (k == 0 and not r.closed) + 2 * (k == many - 1 and not r.closed)))
        for kind, a, b in features(r):
            out.append((kind, r.sort, cut_run(r, a, b), 3))
    return out, shapely.STRtree([shapely.Point(p[2][len(p[2]) // 2, :2]) for p in out])


def kept(i, j, always=False):
    return [
        shapely.LineString(c[:, :2] + c[:, 2:4] * (1.0 if always else 2.2)).buffer(
            4.4 if sort == LOCK else 1.9 if always else 3.4
        )
        for kind, sort, c, _ in pieces()[0]
        if (kind == 0 if always else RULES["kinds"][kind] in ("steps", "deck"))
        and np.abs(c[:, :2] - [(i + 0.5) * CELL, (j + 0.5) * CELL]).max(1).min() < CELL * 0.6
    ]


def standing(trees, i, j):
    near_ = kept(i, j, True)
    if not near_ or not len(trees):
        return trees
    bad = shapely.contains_xy(shapely.union_all(near_), *np.array([t[:2] for t in trees]).T)
    return [t for t, b in zip(trees, bad) if not b]


def gaps(code, i, j):
    import base64

    import bushes

    rows = bushes.read(code)
    open_ = kept(i, j)
    if not len(rows) or not (open_ or kept(i, j, True)):
        return code
    at = np.c_[rows["x"] / 512 + i * CELL, rows["y"] / 512 + j * CELL]
    keep = ~shapely.contains_xy(shapely.union_all(open_ or [shapely.Point()]), *at.T) & ~shapely.contains_xy(
        shapely.union_all(kept(i, j, True) or [shapely.Point()]), *at.T
    )
    return base64.b64encode(rows[keep].tobytes()).decode()


def shore(cell):
    P, T = pieces()
    x0, y0, x1, y1 = cell.bounds
    rows = []
    for run, k in enumerate(sorted(T.query(cell))):
        kind, sort, c, ends = P[k]
        x, y = c[len(c) // 2, :2]
        if x0 <= x < x1 and y0 <= y < y1:
            rows.append(np.c_[c, np.tile([kind, sort, ends, run], (len(c), 1))])
    return np.vstack(rows) if rows else np.zeros((0, 11))


def gates(cell):
    out = []
    w = water()
    for f in w.flights:
        z = [f_level(f, -1), *(f_level(f, k) for k in range(len(f.walls)))]
        for k, g in enumerate(f.gates):
            a, t, b = mitre(f, g)
            if cell.contains(shapely.Point(f.at(g, 0))):
                out.append(
                    [
                        *map(
                            lambda v: round(float(v), 2),
                            (
                                *a,
                                *b,
                                *f.u,
                                z[min(k + 1, len(f.walls))],
                                z[k],
                                f.walls[min(k, len(f.walls) - 1)],
                                f.walls[max(0, k - 1)],
                            ),
                        ),
                        1,
                    ]
                )
    for x in w.weirs:
        if cell.contains(shapely.Point((x[0] + x[2]) / 2, (x[1] + x[3]) / 2)):
            out.append([*x, x[6] + 0.4, x[6] + 0.4, 0])
    return out


def f_level(f, k):
    return float(level([f.at((f.gates[k] + f.gates[k + 1]) / 2 if k >= 0 else f.gates[0] - 1.2, 0)])[0])


def grid(x0, y0, n, pond):
    z = np.full((n, n), np.nan, np.float32)
    vv, uu = np.nonzero(pond)
    if len(vv):
        z[vv, uu] = level(np.c_[uu + x0 + 0.5, vv + y0 + 0.5])
    return z


if __name__ == "__main__":
    import time

    t = time.time()
    w = water()
    print(len(w.Q), "waters", len(w.weirs), "weirs", round(time.time() - t, 1), "s")
    for f in w.flights:
        print("walls", np.round(f.walls, 2), "water", [round(f_level(f, k), 2) for k in range(-1, len(f.walls))])
    t = time.time()
    r = runs()
    print(len(r), "wall runs", round(sum(x.s[-1] for x in r)), "m", round(time.time() - t, 1), "s")
    a = np.concatenate([x.top - x.level for x in r if x.sort == CANAL])
    print("canal wall above water", np.percentile(a, [0, 10, 50, 90, 100]).round(2))
    P, _ = pieces()
    print(len(P), "pieces", {RULES["kinds"][k]: sum(p[0] == k for p in P) for k in range(5)})
