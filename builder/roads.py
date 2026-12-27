import functools
import math
import pickle

import cv2
import numpy as np
import shapely
import shapely.affinity
import things
from land import CELL, HERE
from scipy.ndimage import gaussian_filter1d, map_coordinates, maximum_filter1d, median_filter

import under
import yards

SCALE, FAR = 32, 3.9


@functools.lru_cache(1)
def ground():
    cells = pickle.loads((HERE / "cache/st1_ground.pkl").read_bytes())[0]
    f = HERE / "cache/st1_rides.pkl"
    strands = pickle.loads(f.read_bytes())[1] if f.exists() else []
    lines = [shapely.linestrings(s[:, :2]) for s in strands]
    return cells, strands, shapely.STRtree(lines)


@functools.lru_cache(1)
def spines():
    out = []
    for p in pickle.loads((HERE / "cache/st1_slim.pkl").read_bytes()):
        out.append(p)
    return out, shapely.STRtree([shapely.linestrings(p["at"]) for p in out])


def mapped(i, j, k):
    got = ground()[0].get((i, j))
    return shapely.from_wkb(got[k]) if got else shapely.Polygon()


@functools.lru_cache(1)
def bored():
    """Streets that the map calls tunnels although they run on the ground, through a house: the line, the asphalt and the kerbs beside it."""
    import through

    lines = [l for i, _, l in through.ways() if i in through.RULES["bored"]]
    road = shapely.union_all([through.longer(l, 4.0).buffer(3.2, cap_style="flat", join_style="mitre") for l in lines])
    return (
        lines,
        road,
        shapely.union_all([l.buffer(5.2, cap_style="flat", join_style="mitre") for l in lines]).difference(road),
    )


@functools.lru_cache(256)
def area(i, j, k):
    got = yards.add(i, j, k, mapped(i, j, k))
    _, road, walk = bored()
    box = shapely.box(i * CELL - 16, j * CELL - 16, (i + 1) * CELL + 16, (j + 1) * CELL + 16)
    if not road.intersects(box):
        return got
    return (
        shapely.union_all([got, road.intersection(box)])
        if k < 2
        else shapely.union_all(
            [
                got.difference(road),
                walk.intersection(box).difference(shapely.union_all([yards.add(i, j, 1, mapped(i, j, 1)), road])),
            ]
        )
    )


def wide(i, j, k, area=area):
    return shapely.unary_union(
        [
            area(i + a, j + b, k).intersection(
                shapely.box((i + a) * CELL, (j + b) * CELL, (i + a + 1) * CELL, (j + b + 1) * CELL)
            )
            for a in (-1, 0, 1)
            for b in (-1, 0, 1)
        ]
    )


def surface(shape, service=True):
    x0, y0, x1, y1 = (int(np.floor(v / CELL)) for v in shape.bounds)
    return shapely.unary_union(
        [
            area(i, j, 1 if service else 0).intersection(
                shapely.box(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL)
            )
            for i in range(x0, x1 + 1)
            for j in range(y0, y1 + 1)
        ]
    ).intersection(shape)


def signed(shape, x0, y0, size, step):
    n = int(round(size / step))
    m = np.zeros((n, n), np.uint8)
    at = lambda c: np.round((np.asarray(c)[:, :2] - [x0, y0]) / step * 16 - 8).astype(np.int32)
    for q in getattr(shape, "geoms", [shape]):
        if q.geom_type == "Polygon" and not q.is_empty:
            cv2.fillPoly(m, [at(r.coords) for r in (q.exterior, *q.interiors)], 1, shift=4)
    if not m.any():
        return np.full((n, n), -60.0, np.float32)
    if m.all():
        return np.full((n, n), 60.0, np.float32)
    return (
        cv2.distanceTransform(m, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
        - cv2.distanceTransform(1 - m, cv2.DIST_L2, cv2.DIST_MASK_PRECISE)
    ) * step


def sheet(i, j, k, step=0.125, rim=5.0, holes=None):
    whole = area(i, j, k)
    whole = whole if holes is None else whole.difference(holes)
    d = signed(whole, i * CELL - rim, j * CELL - rim, CELL + 2 * rim, step)
    n = int((CELL + 2 * rim) * 2)
    d = cv2.resize(d, (n, n), interpolation=cv2.INTER_AREA)
    r = int(rim * 2)
    return cv2.GaussianBlur(d, (0, 0), 0.7)[r:-r, r:-r]


def coded(d, scale=SCALE):
    return np.clip(np.round(128 + d * scale), 0, 255).astype(np.uint8)


def edge(i, j, x0, y0, n):
    whole = shapely.unary_union(
        [
            area(i + a, j + b, 1).intersection(
                shapely.box((i + a) * CELL, (j + b) * CELL, (i + a + 1) * CELL, (j + b + 1) * CELL)
            )
            for a in (-1, 0, 1)
            for b in (-1, 0, 1)
        ]
    ).intersection(shapely.box(x0, y0, x0 + n, y0 + n))
    return cv2.resize(signed(whole, x0, y0, n, 0.5), (n, n), interpolation=cv2.INTER_AREA)


def room(p, walk):
    edge = shapely.boundary(walk)
    q = shapely.get_coordinates(shapely.shortest_line(shapely.Point(p), edge))[1]
    way = q - p
    far = np.hypot(*way)
    way = way / far if far > 1e-3 else np.array([1.0, 0.0])
    hit = shapely.LineString([p - way * 25, p + way * 25]).intersection(edge)
    s = (shapely.get_coordinates(hit) - p) @ way
    return float(max(s[s > 0].min(initial=25.0), -s[s < 0].max(initial=-25.0)))


def footed(trees, i, j, turn=0.0, least=1.5, kerb=1.2, trunk=0.25, pit=0.6):
    walk, road = area(i, j, 2), area(i, j, 1)
    path = paving(i, j, 0)[1]
    if not trees or walk.is_empty:
        return trees, []
    P = shapely.points(np.array([t[:2] for t in trees], float))
    parts = [g for g in getattr(walk, "geoms", [walk])]
    at = np.full(len(P), -1)
    a, b = shapely.STRtree(parts).query(P, predicate="within")
    at[a] = b
    keep = []
    pits = []
    for t, p, k in zip(trees, P, at):
        if t[5] == 1:
            if path.contains(p):
                continue
        elif k >= 0:
            if room(np.array(t[:2], float), parts[k]) - trunk < least and road.distance(p) > kerb:
                continue
            pits.append(shapely.affinity.rotate(p.buffer(pit, cap_style="square"), turn, use_radians=True))
        keep.append(t)
    return keep, pits


def trails(walk, road, lines, cars=(), wide=2.7, lane=5.4, away=3.5, reach=2.5, deep=8.0):
    near = shapely.union_all(lines) if len(lines) else shapely.LineString()
    round_ = lambda g, r: shapely.buffer(g, r, quad_segs=4)
    paved = shapely.get_parts(walk)
    paved = paved[~shapely.is_empty(paved)]
    if len(paved) and not road.is_empty:
        road = shapely.simplify(road, 0.05)
        by = shapely.distance(paved, road) <= away
        side = shapely.union_all(paved[by])
        core = round_(round_(shapely.difference(side, round_(road, deep)), -0.3), deep + 0.3)
        paved = [
            *paved[~by],
            shapely.difference(side, round_(road, away)).intersection(shapely.union(round_(near, reach), core)),
        ]
    return round_(
        round_(
            round_(shapely.union_all([round_(near, wide / 2), *(round_(l, lane / 2) for l in cars), *paved]), -0.3), 0.6
        ),
        -0.3,
    )


def far(shape, x0, y0, n, fine=2):
    return -cv2.resize(
        signed(shape.intersection(shapely.box(x0 - 6, y0 - 6, x0 + n + 6, y0 + n + 6)), x0, y0, n, 0.125),
        (n * fine, n * fine),
        interpolation=cv2.INTER_AREA,
    )


def ridden(i, j):
    return shapely.union_all(
        [
            l.buffer(w / 2, cap_style="flat")
            for l, w, _, high in things.lanes(
                shapely.box(i * CELL - 6, j * CELL - 6, (i + 1) * CELL + 6, (j + 1) * CELL + 6)
            )
            if not high
        ]
    ).difference(under.shut())


def paving(i, j, inside=0.3, away=3.5):
    walk = shapely.union(area(i, j, 2), ridden(i, j)).buffer(-inside)
    path = walk.difference(area(i, j, 1).buffer(away))
    shapely.prepare(walk)
    shapely.prepare(path)
    return walk, path


def lanes(i, j, top):
    out = []
    S, T = ground()[1:]
    x0, y0 = i * CELL, j * CELL
    for k in T.query(shapely.box(x0, y0, x0 + CELL, y0 + CELL), predicate="intersects"):
        s = S[k]
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(s[:, :2], axis=0).T))]
        mid = (s[:-1, :2] + s[1:, :2]) / 2
        for u in np.flatnonzero((mid >= [x0, y0]).all(1) & (mid < [x0 + CELL, y0 + CELL]).all(1)):
            if s[u, 4] == 2:
                continue
            high = [(top(*s[v, :2]) or (float("nan"),))[0] if s[u, 4] == 1 else float("nan") for v in (u, u + 1)]
            out.append([*s[u, :2], *s[u + 1, :2], float(s[u, 2]), 2 * (s[u, 3] > 0), d[u], d[u + 1], *high])
    return out


def crosses(at, way, steep=0.5):
    P, T = spines()
    on = np.ones(len(at), bool)
    for a, b in zip(*T.query(shapely.points(at), predicate="dwithin", distance=16)):
        p = P[b]
        k = int(np.hypot(*(p["at"] - at[a]).T).argmin())
        n = p["normal"][k]
        off = float((at[a] - p["at"][k]) @ n)
        if not p["mouth"][k] and -p["right"][k] - 0.5 < off < p["left"][k] + 0.5 and abs(float(way[a] @ n)) < steep:
            on[a] = False
    return on


def free(trees, i, j, room=0.4):
    S, T = ground()[1:]
    near = [
        S[k] for k in T.query(shapely.box(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL), predicate="intersects")
    ]
    if not near or not trees:
        return trees
    lines = shapely.STRtree([shapely.LineString(s[:, :2]).buffer(float(s[:, 2].max()) / 2 + room) for s in near])
    hit = set(lines.query(shapely.points(np.array([t[:2] for t in trees])), predicate="intersects")[0].tolist())
    return [t for k, t in enumerate(trees) if t[5] != 1 or k not in hit]


def tracks(i, j, lines, edge, x0, y0, top):
    out = []
    box = shapely.box(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL)
    n = edge.shape[0]
    for l, w, kind, high in lines:
        cut = l.intersection(box)
        for q in getattr(cut, "geoms", [cut]):
            if q.geom_type != "LineString" or q.length < 1:
                continue
            p = np.array(q.segmentize(2.5).coords)
            d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
            z = [(top(*v) or (float("nan"),))[0] if high else float("nan") for v in p]
            m = (p[:-1] + p[1:]) / 2
            on = edge[np.clip(m[:, 1] - y0, 0, n - 1).astype(int), np.clip(m[:, 0] - x0, 0, n - 1).astype(int)] > 0.3
            f = np.flatnonzero(on)
            v = np.diff(p, axis=0)
            on[f] = crosses(m[f], v[f] / (np.hypot(*v[f].T)[:, None] + 1e-9))
            out += [
                [*p[u], *p[u + 1], w, kind + (0 if high else 2 * on[u]), d[u], d[u + 1], z[u], z[u + 1]]
                for u in range(len(p) - 1)
            ]
    return out


def marks(i, j):
    M, T = paints()
    out = []
    x0, y0 = i * CELL, j * CELL
    box = shapely.box(x0, y0, x0 + CELL, y0 + CELL)
    for k in T.query(box, predicate="intersects"):
        kind, wide, at, s, say, high = M[k]
        l = shapely.LineString(at)
        if kind > 3:
            c = l.centroid
            got = [l] if x0 <= c.x < x0 + CELL and y0 <= c.y < y0 + CELL else []
        else:
            got = [
                q
                for q in getattr(l.intersection(box), "geoms", [l.intersection(box)])
                if q.geom_type == "LineString" and q.length > 0.3
            ]
        for q in got:
            c = np.array(
                (q if kind == 7 else shapely.segmentize(shapely.simplify(q, 0.015), 8.0 if kind < 4 else 3.0)).coords
            )
            a = (s + l.project(shapely.Point(c[0]))) % 9
            out += [
                kind,
                round(wide * 100),
                round(a * 100),
                say,
                len(c),
                *np.round((c - [x0, y0]) * 100).astype(int).ravel().tolist(),
            ]
    return np.array(out, "<i2").tobytes()


@functools.lru_cache(1)
def paints():
    M = [m for m in pickle.loads((HERE / "cache/st1_marks.pkl").read_bytes()) if m[5] == 0] + [
        [3, 0.12, np.array(l.coords), 0.0, 0, 0] for l in bored()[0]
    ]
    return M, shapely.STRtree([shapely.LineString(m[2]) for m in M])


def grain(i, j):
    P, T = spines()
    a = []
    w = []
    for k in T.query(
        shapely.box(i * CELL - 10, j * CELL - 10, (i + 1) * CELL + 10, (j + 1) * CELL + 10), predicate="intersects"
    ):
        p = P[k]
        at = p["at"]
        m = (at[:-1] + at[1:]) / 2
        on = ((m >= [i * CELL - 10, j * CELL - 10]) & (m < [(i + 1) * CELL + 10, (j + 1) * CELL + 10])).all(1)
        v = np.diff(at, axis=0)[on]
        a += np.arctan2(v[:, 1], v[:, 0]).tolist()
        w += (np.hypot(*v.T) * (0.1 if p["small"] else 1)).tolist()
    if not a:
        return MAIN
    z = np.array(w) @ np.exp(4j * np.array(a))
    own = float(np.angle(z) / 4)
    return MAIN if abs(math.remainder(own - MAIN, math.pi / 2)) < math.radians(4) else round(own, 4)


MAIN = round(math.radians(30.0), 4)


def held(x0, y0, n, wide=7):
    road, walk = (np.zeros((n, n), np.uint8) for _ in range(2))
    at = lambda c: np.round((np.asarray(c)[:, :2] - [x0, y0] - 0.5) * 16).astype(np.int32)
    for i in range(x0 // CELL, (x0 + n) // CELL + 1):
        for j in range(y0 // CELL, (y0 + n) // CELL + 1):
            for m, k in ((road, 1), (walk, 2)):
                for q in shapely.get_parts(area(i, j, k)):
                    if q.geom_type == "Polygon" and not q.is_empty:
                        f = np.zeros_like(m)
                        cv2.fillPoly(f, [at(r.coords) for r in (q.exterior, *q.interiors)], 1, shift=4)
                        m |= f
    one = np.ones((3, 3), np.uint8)
    near = road.copy()
    for _ in range(wide):
        near = cv2.dilate(near, one) & (road | walk)
    return cv2.dilate(near, one).astype(np.float32)


@functools.lru_cache(1)
def decks():
    P, _ = spines()
    D = []
    own = []
    for k, p in enumerate(P):
        up = p["place"] == 1
        e = np.flatnonzero(np.diff(np.r_[False, up, False].astype(int)))
        for a, b in zip(e[::2], e[1::2]):
            if b - a > 1:
                D.append(
                    shapely.LineString(p["at"][a:b]).buffer(
                        float((p["left"][a:b] + p["right"][a:b]).max()) / 2 + 4, cap_style="flat"
                    )
                )
                own.append(k)
    return D, shapely.STRtree(D), np.array(own)


@functools.lru_cache(4096)
def beneath(k):
    p = spines()[0][k]
    D, T, own = decks()
    out = np.zeros(len(p["at"]), bool)
    i, j = T.query(shapely.points(p["at"]), predicate="within")
    out[i[own[j] != k]] = True
    return out & (p["place"] == 0)


def level(z, under, far=45):
    out = z.copy()
    e = np.flatnonzero(np.diff(np.r_[False, under, False].astype(int)))
    for a, b in zip(e[::2], e[1::2]):
        a, b = a - 2, b + 1
        if a >= 0 and b < len(z) and b - a < far:
            out[a : b + 1] = np.linspace(z[a], z[b], b + 1 - a)
    return out


SHOULDER = 4.0


def eased(z, at, most=0.14, trust=1.0):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(at, axis=0).T))]
    far = abs(d[:, None] - d) * most
    out = ((z + far).min(1) + (z - far).max(1)) / 2
    off = abs(out - z)
    for k in np.split(np.arange(len(z)), np.flatnonzero(np.diff((off > 0.01).astype(int))) + 1):
        if off[k].max() > trust:
            out[k] = z[k]
    return out


@functools.lru_cache(1)
def rides():
    f = HERE / "cache/st1_rides.pkl"
    W = under.ways()[0]
    low = shapely.union_all([W[k][2].buffer(0.6) for k in {*under.tunnels(), *under.ramps()}])
    rows = [
        (q, r[1])
        for r in (pickle.loads(f.read_bytes())[0] if f.exists() else [])
        if not r[2]
        for q in shapely.get_parts(r[0].difference(low))
        if q.length > 4
    ]
    return rows, shapely.STRtree([r[0] for r in rows])


def bedded(g, road, x0, y0, rows, decks=(), past=1.0, fade=2.0, most=1.0):
    n = g.shape[0]
    box = shapely.box(x0, y0, x0 + n, y0 + n)
    Z, W, A = (np.zeros((n, n), np.float32) for _ in range(3))
    own = np.zeros((n, n), bool)
    at = lambda p: map_coordinates(
        g, np.clip(np.c_[p[:, 1] - y0 - 0.5, p[:, 0] - x0 - 0.5], 0, n - 1).T, order=1, mode="nearest"
    )
    for l, wide, *_ in rows:
        for q in shapely.get_parts(l.intersection(box)):
            if q.geom_type != "LineString" or q.length < 4:
                continue
            c = np.array(shapely.segmentize(q, 1.0).coords)[:, :2]
            way = np.gradient(c, axis=0)
            way /= np.hypot(*way.T)[:, None] + 1e-9
            nr = np.c_[-way[:, 1], way[:, 0]]
            z = eased(
                gaussian_filter1d(
                    median_filter(np.median([at(c + nr * v * wide / 2) for v in (-0.8, 0, 0.8)], 0), 7, mode="nearest"),
                    3.0,
                    mode="nearest",
                ),
                c,
            )
            reach = wide / 2 + past
            near = np.zeros((n, n), np.uint8)
            cv2.polylines(
                near,
                [np.round((c - [x0, y0] - 0.5) * 16).astype(np.int32)],
                False,
                1,
                int(2 * (reach + fade)) + 4,
                shift=4,
            )
            vv, uu = np.nonzero(near)
            p = shapely.points(uu + x0 + 0.5, vv + y0 + 0.5)
            far = shapely.distance(q, p)
            a = np.clip((reach + fade - far) / fade, 0, 1)
            d = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
            w = a / (0.6 + far) ** 2
            Z[vv, uu] += w * np.interp(shapely.line_locate_point(q, p), d, z)
            W[vv, uu] += w
            A[vv, uu] = np.maximum(A[vv, uu], a)
            own[vv, uu] |= far <= wide / 2 + 0.3
    ok = W > 0
    move = np.where(ok, Z / np.maximum(W, 1e-9) - g, 0)
    A = A * (1 - road) * np.where(own, 1, np.clip((most + 0.4 - move) / 0.4, 0, 1))
    if len(decks) and ok.any():
        vv, uu = np.nonzero(ok)
        A[vv, uu] *= np.clip(
            (shapely.distance(shapely.union_all(list(decks)), shapely.points(uu + x0 + 0.5, vv + y0 + 0.5)) - 2) / 8,
            0,
            1,
        )
    return (g + move * A).astype(np.float32)


def graded(g, x0, y0, pond, past=1.0, fade=1.5, hold=1, wall=2.0):
    import soil

    n = g.shape[0]
    box = shapely.box(x0, y0, x0 + n, y0 + n)
    P, T = spines()
    Z, W, A, K = (np.zeros((n, n), np.float32) for _ in range(4))
    at = lambda p: map_coordinates(
        g, np.clip(np.c_[p[:, 1] - y0 - 0.5, p[:, 0] - x0 - 0.5], 0, n - 1).T, order=1, mode="nearest"
    )
    for k in T.query(box, predicate="intersects"):
        p = P[k]
        inside = ((p["at"] >= [x0, y0]) & (p["at"] < [x0 + n, y0 + n])).all(1) & (p["place"] == 0)
        e = np.flatnonzero(np.diff(np.r_[False, inside, False].astype(int)))
        for a, b in zip(e[::2], e[1::2]):
            if b - a < 4:
                continue
            c, nr, l, r = p["at"][a:b], p["normal"][a:b], p["left"][a:b], p["right"][a:b]
            f = np.array([-0.8, -0.4, 0, 0.4, 0.8])
            half = (l + r) / 2
            mid = (l - r) / 2
            h = np.stack([at(c + nr * (mid + half * v)[:, None]) for v in f], 1)
            soft = lambda v, s: gaussian_filter1d(median_filter(v, 5, mode="nearest"), s, mode="nearest")
            raw = soft(level(np.median(h, 1), beneath(k)[a:b]), 2.5)
            z = eased(raw, c)
            tilt = soft(((h[:, 3:] - h[:, 1::-1]) @ (1 / np.array([0.8, 1.6])) / 2) / np.maximum(half, 1.5), 5.0)
            tilt = np.clip(tilt, -0.06, 0.06)
            more = 0.6 if p["small"] else past
            line = shapely.LineString(c)
            side = gaussian_filter1d(
                maximum_filter1d(np.where(beneath(k)[a:b], SHOULDER, 0.0), 5, mode="nearest"), 2.0, mode="nearest"
            )
            wide = [
                gaussian_filter1d(maximum_filter1d(v, 9, mode="nearest"), 2.0, mode="nearest") + more + side
                for v in (l, r)
            ]
            reach = float(max(k.max() for k in wide))
            near = np.zeros((n, n), np.uint8)
            cv2.polylines(
                near,
                [np.round((c - [x0, y0] - 0.5) * 16).astype(np.int32)],
                False,
                1,
                int(2 * (reach + fade)) + 4,
                shift=4,
            )
            vv, uu = np.nonzero(near)
            if not len(vv):
                continue
            X, Y = uu + x0 + 0.5, vv + y0 + 0.5
            pts = shapely.points(X, Y)
            far = shapely.distance(line, pts)
            on = far < reach + fade
            if not on.any():
                continue
            X, Y, far, pts, vv, uu = (q[on] for q in (X, Y, far, pts, vv, uu))
            d = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
            ends = np.minimum(
                np.clip(d / 10, 0, 1) if a > 0 and p["place"][a - 1] == 1 else 1.0,
                np.clip((d[-1] - d) / 10, 0, 1) if b < len(p["place"]) and p["place"][b] == 1 else np.ones(len(d)),
            )
            s = shapely.line_locate_point(line, pts)
            u = np.interp(s, d, np.arange(len(d)))
            q = np.minimum(u.astype(int), len(d) - 1)
            side = (X - c[q, 0]) * nr[q, 0] + (Y - c[q, 1]) * nr[q, 1]
            reach = np.where(side > 0, np.interp(s, d, wide[0]), np.interp(s, d, wide[1]))
            h1 = np.interp(s, d, z) + np.interp(s, d, tilt) * (side - np.interp(s, d, mid))
            a1 = np.clip((reach + fade - far) / fade, 0, 1) * np.interp(s, d, ends)
            w = a1 * (0.05 if p["small"] else 1) / (0.6 + far) ** 2
            Z[vv, uu] += w * h1
            W[vv, uu] += w
            A[vv, uu] = np.maximum(A[vv, uu], a1)
            K[vv, uu] = np.maximum(K[vv, uu], np.clip(reach - more + 1.5 - far, 0, 1))
    ok = (W > 0) & ~pond
    K = np.maximum(K, held(x0, y0, n, hold))
    out = g.copy()
    move = Z[ok] / W[ok] - g[ok]
    out[ok] = g[ok] + move * A[ok] * np.maximum(K[ok], np.clip((1.1 - abs(move)) / 0.6, 0, 1))
    L, LT = rides()
    import bridges

    _, QS, QT = bridges.feet()
    out = np.where(
        pond,
        out,
        bedded(
            out,
            A,
            x0,
            y0,
            [L[k] for k in LT.query(box, predicate="intersects")],
            [QS[k] for k in QT.query(box, predicate="intersects")],
        ),
    )
    from land import world

    H, HT, *_ = world()
    home = soil.raster([H[k][1] for k in HT.query(box, predicate="intersects")], x0, y0, n).astype(np.uint8)
    return (
        (g + (out - g) * np.clip(cv2.distanceTransform(1 - home, cv2.DIST_L2, 5) / wall, 0, 1)).astype(np.float32)
        if home.any()
        else out
    )
