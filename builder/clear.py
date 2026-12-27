import functools

import cv2
import numpy as np
import shapely
from scipy.spatial import cKDTree

GAP, FOOT, SHIFT, KERB, SPREAD = 0.6, 1.35, 1.8, 0.25, 1.08
STEEP = float(np.tan(np.radians(35)))
WALK = ("footway", "path", "cycleway", "pedestrian", "steps")


def join(lines):
    return shapely.union_all([l.buffer(w / 2, cap_style="flat") for l, w in lines]) if lines else shapely.Polygon()


def drawn(way, x0, y0):
    big = cv2.resize(way.astype(np.float32), None, fx=2, fy=2, interpolation=cv2.INTER_LINEAR)
    lines, kin = cv2.findContours((big > 128 - 16 * KERB).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    kin = kin[0] if kin is not None else []
    at = lambda c: c[:, 0] / 4 + [x0 + 0.125, y0 + 0.125]
    full = []
    for k, c in enumerate(lines):
        if kin[k][3] >= 0 or len(c) < 3:
            continue
        holes = []
        q = kin[k][2]
        while q >= 0:
            if len(lines[q]) > 2:
                holes.append(at(lines[q]))
            q = kin[q][0]
        full.append(shapely.make_valid(shapely.Polygon(at(c), holes)))
    return shapely.union_all(full).buffer(0.125, join_style="mitre") if full else shapely.Polygon()


@functools.lru_cache(8)
def lines(i, j):
    import land
    import things

    box = shapely.box(i * land.CELL - 6, j * land.CELL - 6, (i + 1) * land.CELL + 6, (j + 1) * land.CELL + 6)
    L, T = land.world()[2:4]
    shape = join(
        [(l, 2 * FOOT) for l, t in (L[k] for k in T.query(box, predicate="intersects")) if t["highway"] in WALK]
        + [(l, w) for l, w, *_ in things.lanes(box)]
    ).intersection(box)
    return shape


def paved(i, j, way, x0, y0):
    shape = lines(i, j).union(drawn(way, x0, y0))
    shapely.prepare(shape)
    return shape


def gap(shape, at):
    at = np.asarray(at, float).reshape(-1, 2)
    return shapely.distance(shape, shapely.points(at)) if not shape.is_empty else np.full(len(at), 99.0)


def aside(shape, at, reach, shift=SHIFT):
    at = np.asarray(at, float).reshape(-1, 2).copy()
    need = np.broadcast_to(np.asarray(reach, float), len(at)) + GAP
    bad = gap(shape, at) < need
    if not bad.any():
        return at, np.ones(len(at), bool)
    was = at[bad]
    ends = shapely.get_coordinates(shapely.shortest_line(shape.boundary, shapely.points(was))).reshape(-1, 2, 2)[:, 0]
    way = (was - ends) * np.where(shapely.contains_xy(shape, *was.T), -1, 1)[:, None]
    long = np.hypot(*way.T)
    now = ends + way / np.maximum(long, 1e-6)[:, None] * (need[bad] + 0.03)[:, None]
    ok = (long > 1e-6) & (np.hypot(*(now - was).T) <= shift) & (gap(shape, now) >= need[bad])
    at[bad] = np.where(ok[:, None], now, was)
    keep = ~bad
    keep[np.flatnonzero(bad)[ok]] = True
    return at, keep


def trees(rows, shape, i, j, blocked, street, x0, y0, ground):
    if not rows:
        return rows
    at, keep = aside(shape, [t[:2] for t in rows], [min(0.4, 0.1 + t[3] * 0.02) for t in rows])
    out = []
    for t, (x, y), k in zip(rows, at, keep):
        v, u = int(y - y0), int(x - x0)
        if not k:
            continue
        if (x, y) != (t[0], t[1]):
            if (
                blocked[v, u]
                or t[5] == 0
                and street[v, u]
                or not (i * 128 <= x < (i + 1) * 128 and j * 128 <= y < (j + 1) * 128)
            ):
                continue
            t = [float(x), float(y), float(ground[v, u]), *t[3:]]
        out.append(t)
    return out


def slope(ground, pad):
    o = pad % 2
    g = ground[o::2, o::2].astype(np.float32)
    a, b, c, d = g[:-1, :-1], g[:-1, 1:], g[1:, :-1], g[1:, 1:]
    s = np.maximum(np.hypot(b - a, c - a), np.hypot(d - c, d - b)) / 2
    n = ground.shape[0]
    return np.pad(s.repeat(2, 0).repeat(2, 1), ((o, n), (o, n)), mode="edge")[:n, :n]


def tall(size):
    return 0.62 + 0.42 * np.asarray(size)


def noise(x, y):
    a, b = np.mod(np.asarray(x) * 0.1031, 1), np.mod(np.asarray(y) * 0.1031, 1)
    d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33)
    return np.mod((a + d + b + d) * (a + d), 1)


def packed(rows, x0, y0):
    b = np.asarray(rows, float).reshape(-1, 4)
    return np.clip(np.floor((b[:, :2] - [x0, y0]) * 2), 0, 255)


def settled(p, x0, y0):
    return np.c_[x0 + (p[:, 0] + noise(p[:, 0], p[:, 1] * 1.7)) / 2, y0 + (p[:, 1] + noise(p[:, 1], p[:, 0] * 1.7)) / 2]


def scatter(rows, shape, x0, y0):
    if not rows:
        return rows
    b = np.asarray(rows, float).reshape(-1, 4)
    g = gap(shape, settled(packed(b, x0, y0), x0, y0)) - GAP - 0.7 * tall(b[:, 3])
    b[:, 3] *= np.where(g < SPREAD, -1, 1)
    return b[g >= 0].tolist()


UNKNOWN, FAMILY = 0.55, 40.0


def grown(x, y, girth, seen):
    return (
        float(np.clip(3.2 + 8.2 * girth**0.62, 4, 21))
        if girth != UNKNOWN
        else float(np.clip(seen, 4.4 + 1.4 * ((x * 7.31 + y * 3.17) % 1), 12))
    )


def kin(at, sort, ours, listed, kind):
    known = np.flatnonzero(kind > 0)
    open1 = np.flatnonzero((np.asarray(sort) == 0) & np.asarray(ours, bool))
    out = np.array(sort)
    if not len(known) or not len(open1):
        return out
    d, n = cKDTree(np.asarray(listed)[known]).query(np.asarray(at)[open1], distance_upper_bound=FAMILY)
    hit = np.isfinite(d)
    out[open1[hit]] = kind[known[n[hit]]]
    return out
