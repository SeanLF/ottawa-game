import base64
import functools
import json

import cv2
import numpy as np
import shapely
from scipy.ndimage import gaussian_filter

import clear
from land import CELL, HERE, local, rings

KINDS = (
    "shrub",
    "lilac",
    "dogwood",
    "column",
    "mound",
    "cedar",
    "box",
    "plume",
    "reed",
    "bloom",
    "cover",
    "climber",
    "sapling",
    "willow",
    "planter",
)
SHRUB, LILAC, DOGWOOD, COLUMN, MOUND, CEDAR, BOX, PLUME, REED, BLOOM, COVER, CLIMBER, SAPLING, WILLOW, PLANTER = range(
    15
)
BOTH, DREAM, TODAY = 0, 32, 64
ROW = np.dtype(
    [("x", "<u2"), ("y", "<u2"), ("high", "u1"), ("wide", "u1"), ("deep", "u1"), ("turn", "u1"), ("kind", "u1")]
)
TALL = {
    LILAC: (1.8, 2.6),
    SHRUB: (0.9, 1.5),
    DOGWOOD: (1.2, 1.9),
    MOUND: (0.5, 1.0),
    PLUME: (0.9, 1.6),
    BLOOM: (0.6, 1.0),
    COVER: (0.22, 0.38),
    REED: (1.3, 2.1),
    COLUMN: (1.8, 3.2),
}
WIDTH = {
    LILAC: 0.95,
    SHRUB: 1.15,
    DOGWOOD: 1.1,
    MOUND: 1.7,
    PLUME: 0.85,
    BLOOM: 1.25,
    COVER: 4.2,
    REED: 0.75,
    COLUMN: 0.36,
}


@functools.lru_cache(1)
def tags():
    want = {
        "land": {"scrub": "scrub", "shrub": "scrub"},
        "land_use": {"flowerbed": "bed", "garden": "garden"},
        "infrastructure": {"hedge": "hedge"},
    }
    shape, kind = [], []
    for name, classes in want.items():
        for e in json.loads((HERE / f"cache/ov_{name}.geojson").read_text())["features"]:
            k = classes.get(e["properties"].get("class"))
            g = e["geometry"]
            if k == "hedge" and g["type"] == "LineString":
                shape.append(shapely.LineString(local(g["coordinates"])))
                kind.append(k)
            elif k and k != "hedge":
                for r in rings(g):
                    c = [local(q) for q in r]
                    shape.append(shapely.Polygon(c[0], c[1:]).buffer(0))
                    kind.append(k)
    return shape, kind, shapely.STRtree(shape)


@functools.lru_cache(1)
def canals():
    return [
        shapely.Polygon(local(r[0])).buffer(3)
        for e in json.loads((HERE / "cache/ov_water.geojson").read_text())["features"]
        if e["properties"].get("class") == "canal"
        for r in rings(e["geometry"])
    ]


@functools.lru_cache(1)
def marks():
    return [(m["mx"], m["my"], m["r"] + 4) for m in json.loads((HERE / "page/models/index.json").read_text())]


LEAF = (2.197, 3.967, -4.161, -15.058, 7.774, 2.47, 1.41, 13.241)


def greens(photo, n, pad):
    small = lambda a: cv2.resize(a, (CELL, CELL), interpolation=cv2.INTER_AREA)
    p = np.flipud(cv2.imdecode(np.frombuffer(photo, np.uint8), cv2.IMREAD_COLOR)).astype(np.float32)
    m, g = small(p), p.mean(-1)
    s = m.sum(-1) + 6
    sd = np.sqrt(np.maximum(small(g * g) - small(g) ** 2, 0)) / (s / 3)
    G, B, L = m[..., 1] / s - 1 / 3, m[..., 0] / s - 1 / 3, np.log(s / 300)
    f = np.dstack([np.ones_like(G), G * 30, B * 30, L, G * 30 * L, B * 30 * L, sd * 5, L * L]) @ np.array(
        LEAF, np.float32
    )
    return cv2.copyMakeBorder(
        (1 / (1 + np.exp(-np.clip(f, -20, 20)))).astype(np.float32), pad, pad, pad, pad, cv2.BORDER_REPLICATE
    )[:n, :n]


def rim(m):
    return (np.clip(m, 108, 148).astype(np.uint8) + 2) & 252


def scatter(bush, x0, y0):
    b = np.asarray(bush, float).reshape(-1, 4)
    return base64.b64encode(
        np.c_[
            clear.packed(b, x0, y0),
            np.clip(np.where(b[:, 3] < 0, -b[:, 3] * 32, np.maximum(64, b[:, 3] * 128)), 0, 255),
        ]
        .astype(np.uint8)
        .tobytes()
    ).decode()


def turf(H, tight, photo):
    n = H.shape[0]
    m = ((gaussian_filter(greens(photo, n, (n - CELL) // 2), 0.7) > 0.66) & (H < 2.6) & ~tight).astype(np.uint8)
    m = cv2.morphologyEx(
        cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3))),
        cv2.MORPH_CLOSE,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)),
    )
    parts, info = cv2.connectedComponentsWithStats(m)[1:3]
    return (m > 0) & (info[:, 4][parts] > 18)


def plant(i, j, x0, y0, H, tight, wet, edge, df, soft, trees, near, photo):
    return sown(
        i,
        j,
        x0,
        y0,
        H,
        tight,
        wet,
        edge,
        df,
        soft,
        trees,
        near,
        photo,
        shapely.Polygon(),
        np.zeros_like(H),
        (H.shape[0] - CELL) // 2,
    )[0]


def sown(
    i,
    j,
    x0,
    y0,
    H,
    tight,
    wet,
    edge,
    df,
    soft,
    trees,
    near,
    photo,
    paths,
    ground,
    pad,
    rail=None,
    paving=None,
    decks=None,
):
    n = H.shape[0]
    rng = np.random.default_rng((i + 700) * 2003 + j + 700)
    rows = []
    full = np.zeros((n, n), np.uint8)
    away = lambda m: (
        cv2.distanceTransform((~m).astype(np.uint8), cv2.DIST_L2, 5) if m.any() else np.full((n, n), 99.0, np.float32)
    )
    db, dw = away(tight), away(wet)
    likely = gaussian_filter(greens(photo, n, pad), 0.7)
    leaf = likely > 0.6
    lawn = likely > 0.66
    road = edge > -0.5
    path = df < 1.5
    slope = clear.slope(ground, pad)
    steep = cv2.dilate((slope > clear.STEEP).astype(np.uint8), np.ones((3, 3))) > 0
    free = ~tight & ~wet & ~road & ~path & ~steep
    boxed = shapely.box(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL)
    stem = np.array([t[:2] for t in trees if t[5] == 0]).reshape(-1, 2)
    taste = gaussian_filter(rng.random((n, n)), 7)
    taste = (np.argsort(np.argsort(taste.ravel())) / taste.size).reshape(n, n)
    open_ = gaussian_filter(rng.random((n, n)), 2.2)
    open_ = open_ > np.quantile(open_, 0.64)
    MARKS = [m for m in marks() if abs(m[0] - x0 - n / 2) < n + m[2] and abs(m[1] - y0 - n / 2) < n + m[2]]
    spot = lambda x, y: (int(np.clip(y - y0, 0, n - 1)), int(np.clip(x - x0, 0, n - 1)))

    def put(kind, x, y, high, wide, deep=None, turn=None, when=BOTH, gap=0.55, force=False):
        if not (i * CELL <= x < (i + 1) * CELL and j * CELL <= y < (j + 1) * CELL) or any(
            (x - a) ** 2 + (y - b) ** 2 < r * r for a, b, r in MARKS
        ):
            return False
        v, u = spot(x, y)
        if not force:
            r = max(0, min(3, int(wide * gap)))
            if (
                not free[v, u]
                or full[max(0, v - r) : v + r + 1, max(0, u - r) : u + r + 1].any()
                or len(stem)
                and np.hypot(*(stem - [x, y]).T).min() < 0.7
            ):
                return False
            full[v, u] = 1
        rows.append(
            (
                min(65535, (x - i * CELL) * 512),
                min(65535, (y - j * CELL) * 512),
                np.clip(high * 28, 1, 255),
                np.clip(wide * 24, 1, 255),
                np.clip((deep or wide) * 24, 1, 255),
                int((rng.random() if turn is None else (turn / (2 * np.pi)) % 1) * 256) % 256,
                kind | when,
                x,
                y,
            )
        )
        return True

    def grow(kind, x, y, when=BOTH, size=1.0, force=False):
        a, b = TALL[kind]
        h = rng.uniform(a, b) * size
        return put(kind, x, y, h, h * WIDTH[kind] * rng.uniform(0.88, 1.15), None, None, when, force=force)

    def group(kind, x, y, when=BOTH, size=1.0, many=None):
        a, b = TALL[kind]
        h = rng.uniform(a + 0.3 * (b - a), b) * size
        w = h * WIDTH[kind]
        many = many or int(rng.integers(3, 7))
        turn = rng.random() * 6.28
        got = 0
        for k in range(many):
            r = 0.62 * w * np.sqrt(k) * rng.uniform(0.85, 1.15)
            q = max(0.68, 1 - 0.13 * np.sqrt(k)) * rng.uniform(0.88, 1.12)
            got += put(
                kind,
                x + np.cos(turn + k * 2.4) * r,
                y + np.sin(turn + k * 2.4) * r,
                h * q,
                w * q * rng.uniform(1.1, 1.35),
                when=when,
                gap=0.2,
            )
        if got:
            v, u = spot(x, y)
            cv2.circle(full, (u, v), int(0.62 * w * np.sqrt(many) + 1.6), 1, -1)
        return got

    def mass(kind, vv, uu, high, when=BOTH):
        inner = np.zeros((n, n), np.uint8)
        inner[vv, uu] = 1
        deep = cv2.distanceTransform(inner, cv2.DIST_L2, 3)[vv, uu]
        done = np.zeros((0, 3))
        for k in rng.permutation(len(vv)):
            if len(done) > 60:
                break
            v, u = vv[k], uu[k]
            if len(vv) > 30 and open_[v, u]:
                continue
            h = float(np.clip(high[k], 0.45, 2.7)) * min(1.0, 0.7 + 0.15 * deep[k]) * rng.uniform(0.85, 1.2)
            h = min(max(h, TALL[kind][0] * 0.85), TALL[kind][1] * 1.1)
            w = min(2.7, h * WIDTH[kind] * rng.uniform(1.1, 1.4))
            x, y = x0 + u + rng.random(), y0 + v + rng.random()
            if len(done) and (np.hypot(done[:, 0] - x, done[:, 1] - y) < 0.31 * (done[:, 2] + w)).any():
                continue
            if put(kind, x, y, h, w, when=when, gap=0.2):
                done = np.vstack([done, [x, y, w]])
        cv2.dilate(inner, np.ones((3, 3)), dst=inner)
        full[inner > 0] = 1

    def line(a, b, high, thick, kind, when=BOTH, most=3.2):
        a, b = np.asarray(a, float), np.asarray(b, float)
        long = np.hypot(*(b - a))
        many = max(1, round(long / most))
        turn = np.arctan2(*(b - a)[::-1])
        for k in range(many):
            q = a + (b - a) * (k + 0.5) / many
            v, u = spot(*q)
            if tight[v, u] or wet[v, u] or road[v, u] or df[v, u] < 1.2 or steep[v, u] or full[v, u]:
                continue
            if put(kind, *q, high, long / many + 0.12, thick, turn, when, force=True):
                cv2.line(
                    full,
                    tuple(int(c) for c in a + (b - a) * k / many - [x0, y0]),
                    tuple(int(c) for c in a + (b - a) * (k + 1) / many - [x0, y0]),
                    1,
                    1,
                )

    def by_height(h, t, wetness):
        if wetness < 7 and t < 0.6:
            return DOGWOOD if t < 0.38 else SHRUB
        if h > 1.75:
            return (LILAC, DOGWOOD, SHRUB, COLUMN, LILAC)[int(t * 4.99)]
        if h > 0.95:
            return (SHRUB, DOGWOOD, BLOOM, MOUND, LILAC, SHRUB, PLUME)[int(t * 6.99)]
        return (BLOOM, PLUME, MOUND, SHRUB, COVER, BLOOM, PLUME)[int(t * 6.99)]

    shape, what, tree = tags()
    bank = [c for c in canals() if c.intersects(boxed)]
    dug = lambda x, y: any(
        c.contains(shapely.Point(x, y).buffer(5)) or c.distance(shapely.Point(x, y)) < 5 for c in bank
    )
    tagged = [(shape[k], what[k]) for k in tree.query(boxed.buffer(4), predicate="intersects")]
    for g, k in tagged:
        if k == "hedge":
            c = np.array(g.simplify(0.3).coords)
            for a, b in zip(c[:-1], c[1:]):
                line(a, b, 1.4, 0.8, CEDAR)
    halo = cv2.dilate((H > 3.0).astype(np.uint8), np.ones((3, 3))) > 0
    low = (H > 0.38) & (H < 2.6) & leaf & free & ~halo & (db > 0.9)
    low = (
        (
            cv2.morphologyEx(
                low.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
            )
            > 0
        )
        & free
        & ~halo
        & (db > 0.9)
    )
    many, mark, stats, _ = cv2.connectedComponentsWithStats(low.astype(np.uint8), connectivity=8)
    for c in range(1, many):
        if not 5 <= stats[c, 4] <= 500:
            continue
        a, b, w, h = stats[c, :4]
        vv, uu = np.nonzero(mark[b : b + h, a : a + w] == c)
        vv += b
        uu += a
        (cx, cy), (rw, rh), angle = cv2.minAreaRect(np.c_[uu, vv].astype(np.float32))
        rw += 1
        rh += 1
        long, short = max(rw, rh), min(rw, rh)
        high = float(np.percentile(H[vv, uu], 80))
        lean = float(slope[vv, uu].mean())
        if lean > 0.3 and (len(vv) < 14 or high < 0.9):
            continue
        way = np.radians(angle + (0 if rw >= rh else 90))
        if long >= 6 and short <= 3.4 and lean < 0.3 and len(vv) > 0.5 * long * short:
            d = np.array([np.cos(way), np.sin(way)]) * (long - 0.6) / 2
            m = np.array([cx + x0 + 0.5, cy + y0 + 0.5])
            line(
                m - d,
                m + d,
                np.clip(high * 1.08, 0.7, 2.5),
                np.clip(short * 0.55, 0.6, 1.5),
                CEDAR if high > 1.15 else BOX,
            )
            continue
        zone = (taste[vv, uu] * 4.99).astype(int)
        for q in np.unique(zone):
            m = zone == q
            v, u = vv[m], uu[m]
            mass(
                by_height(high, float(taste[v, u].mean()), float(dw[v, u].mean())),
                v,
                u,
                np.maximum(H[v, u] * 1.1, high * 0.8),
            )
    for g, k in tagged:
        if k == "hedge":
            continue
        area = g.intersection(boxed)
        step = {"scrub": 1.7, "bed": 0.85, "garden": 1.5}[k]
        if area.is_empty:
            continue
        if k == "garden":
            for ring in (
                r
                for q in getattr(area.buffer(-0.9), "geoms", [area.buffer(-0.9)])
                if q.geom_type == "Polygon" and not q.is_empty
                for r in (q.exterior,)
            ):
                for d in np.arange(0, ring.length, step):
                    if rng.random() < 0.7:
                        q = ring.interpolate(d + rng.uniform(-0.3, 0.3))
                        v, u = spot(q.x, q.y)
                        grow((BLOOM, SHRUB, PLUME, MOUND, LILAC, BLOOM)[int(taste[v, u] * 5.99)], q.x, q.y)
            continue
        a, b, c, d = area.bounds
        for y in np.arange(b, d, step):
            for x in np.arange(a, c, step):
                X, Y = x + rng.uniform(0, step), y + rng.uniform(0, step)
                if area.contains(shapely.Point(X, Y)):
                    v, u = spot(X, Y)
                    grow(
                        (BLOOM, PLUME, BLOOM, MOUND)[int(taste[v, u] * 3.99)]
                        if k == "bed"
                        else (SHRUB, DOGWOOD, LILAC, DOGWOOD, SHRUB)[int(taste[v, u] * 4.99)],
                        X,
                        Y,
                    )
    for o, p, t in near:
        dice = np.random.default_rng(abs(int(o)) % 2**31 + 7)
        small = p.area < 460
        style = int(dice.integers(0, 5))
        keen, wild, corner, vine = dice.random(4)
        ring = np.array(shapely.geometry.polygon.orient(p.simplify(0.4), 1.0).exterior.coords)
        for a, b in zip(ring[:-1], ring[1:]):
            long = np.hypot(*(b - a))
            if long < 3:
                continue
            u1 = (b - a) / long
            out = np.array([u1[1], -u1[0]])
            mid = (a + b) / 2
            look = mid + out * 2.2
            v, u = spot(*look)
            street = next((d for d in range(3, 24) if edge[spot(*(mid + out * d))] > -0.5), 99)
            here = [bool(lawn[spot(*(a + u1 * d + out * 2.0))]) for d in np.arange(1, long, 1.5)] or [False]
            share = float(np.mean(here))
            if street < 20 and share > 0.35 and small and dice.random() < 0.3:
                deep = next((d for d in np.arange(2.5, street, 0.5) if not free[spot(*(mid + out * (d + 1.0)))]), 0)
                if deep >= 3.5:
                    door = dice.uniform(0.3, 0.7) * long
                    e0, e1 = a + out * (deep - 0.2), b + out * (deep - 0.2)
                    line(e0, e0 + u1 * (door - 0.9), 0.85, 0.6, BOX)
                    line(e0 + u1 * (door + 0.9), e1, 0.85, 0.6, BOX)
            keep = keen < (0.8 if small else 0.55) if street < 26 else keen < 0.35
            d = 1.0
            if corner < 0.3 and small and street < 26:
                for q in (a + u1 * 0.7, b - u1 * 0.7):
                    s = spot(*(q + out * 1.4))
                    if lawn[s]:
                        grow(COLUMN, *(q + out * 0.9))
            while d < long - 0.7:
                kind = (
                    (BOX,) * 3,
                    (SHRUB, BLOOM, MOUND),
                    (BLOOM, PLUME, BLOOM),
                    (MOUND, MOUND, SHRUB),
                    (LILAC, SHRUB, DOGWOOD),
                )[style][int(dice.integers(0, 3))]
                q = a + u1 * d
                s = spot(*(q + out * 2.0))
                if kind == BOX:
                    if keep and lawn[s] and lawn[spot(*(q + u1 * 2.0 + out * 2.0))] and d + 2.4 < long:
                        line(q + out * 0.85, q + u1 * 2.3 + out * 0.85, 0.75, 0.7, BOX)
                    d += 2.6
                    continue
                h = dice.uniform(*TALL[kind]) * (0.85 if small else 1.1)
                w = h * WIDTH[kind]
                q = q + out * (0.45 + w / 2)
                if keep and lawn[s] and dice.random() < 0.86:
                    put(kind, *q, h, w)
                elif free[spot(*q)] and edge[spot(*(q + out * 1.2))] < -1.2 and dice.random() < 0.75:
                    put(kind, *q, h, w, None, None, DREAM)
                d += max(0.9, w * 0.92)
            if small and share > 0.35 and long > 4.5 and vine < 0.10 and street < 40:
                put(
                    CLIMBER,
                    *(a + u1 * min(long * 0.3, 2.4) + out * 0.12),
                    dice.uniform(3.2, 5.6),
                    min(4.2, long * 0.5),
                    0.3,
                    np.arctan2(u1[1], u1[0]),
                    BOTH,
                    force=True,
                )
    for v, u in rng.permutation(np.argwhere(free & (dw < 5.5) & (dw > 0.6) & (db > 2)))[:900]:
        x, y = x0 + u + rng.random(), y0 + v + rng.random()
        t = taste[v, u]
        near_edge = dw[v, u] < 2.6
        if not dug(x, y) and leaf[v, u] and rng.random() < 0.5:
            grow(REED if near_edge and t < 0.5 else DOGWOOD if t < 0.75 else SHRUB, x, y)
    for x, y, z, h, w, made in trees:
        if made or not lawn[spot(x, y)]:
            continue
        t = rng.random()
        when = BOTH if t < 0.07 else DREAM if t < 0.6 else None
        if when is None:
            continue
        kind = (COVER, BLOOM, COVER, PLUME)[int(rng.integers(0, 4))]
        for k in range(int(rng.integers(3, 7))):
            a = k * 2.4 + t * 9
            r = 0.95 + 0.5 * rng.random()
            grow(kind, x + np.cos(a) * r, y + np.sin(a) * r, when)
    fall = gaussian_filter(edge.astype(np.float32), 1.5)
    gv, gu = np.gradient(fall)
    for x, y, z, h, w, made in trees:
        v, u = spot(x, y)
        if made or lawn[v, u] or not -25 < edge[v, u] < -0.4 or db[v, u] < 1.9:
            continue
        dice = np.random.default_rng(int(abs(x) * 97 + abs(y) * 31) % 2**31)
        keen = dice.random()
        g = np.array([gu[v, u], gv[v, u]])
        size = np.hypot(*g)
        if keen > 0.62 or size < 0.2:
            continue
        along = np.array([-g[1], g[0]]) / size
        for side in (1, -1) if keen < 0.24 else (1,) if keen < 0.43 else (-1,):
            q = np.array([x, y]) + along * side * 1.75
            ends = [spot(*(q + along * e)) for e in (-1.1, 0, 1.1)]
            if all(free[e] and edge[e] < -0.7 for e in ends):
                put(PLANTER, *q, dice.uniform(0.92, 1.12), 1.9, 0.62, np.arctan2(along[1], along[0]), BOTH, force=True)
    plot = lawn & ~road & ~tight & ~wet
    inner = cv2.distanceTransform(plot.astype(np.uint8), cv2.DIST_L2, 5)
    count, parts, info, _ = cv2.connectedComponentsWithStats(plot.astype(np.uint8), connectivity=4)
    size = info[:, 4][parts]
    thick = cv2.dilate(np.where(plot, inner, 0).astype(np.float32), np.ones((15, 15)))
    strip = plot & free & (thick < 3.2) & (size > 14) & (edge < -3.2) & (H < 2.6)
    for v, u in rng.permutation(np.argwhere(strip))[:700]:
        x, y = x0 + u + rng.random(), y0 + v + rng.random()
        t = taste[v, u]
        if 0.1 < t < 0.78:
            grow((PLUME, BLOOM, SHRUB, COVER, MOUND, DOGWOOD, SHRUB, BLOOM)[int((t - 0.1) / 0.68 * 7.99)], x, y)
    rim = (
        lawn
        & free
        & (inner > 0.9)
        & (inner < 2.4)
        & (thick > 4)
        & (edge < -3)
        & (H < 0.35)
        & (dw > 4)
        & (taste > 0.42)
        & (taste < 0.5)
    )
    beds = []
    for v, u in rng.permutation(np.argwhere(rim))[:90]:
        if len(beds) > 4:
            break
        if (
            all((v - a) ** 2 + (u - b) ** 2 > 17**2 for a, b in beds)
            and not full[v, u]
            and group((SHRUB, BLOOM, PLUME, DOGWOOD, LILAC)[int(rng.integers(0, 5))], x0 + u + 0.5, y0 + v + 0.5)
        ):
            beds.append((v, u))
    bank2 = lawn & free & (slope > 0.2) & (inner > 1.5) & (edge < -3) & (H < 0.6) & (dw > 3)
    beds = []
    for v, u in rng.permutation(np.argwhere(bank2))[:160]:
        if len(beds) > 7:
            break
        if (
            all((v - a) ** 2 + (u - b) ** 2 > 13**2 for a, b in beds)
            and not full[v, u]
            and group(
                (SHRUB, DOGWOOD, LILAC, SHRUB, PLUME, MOUND, DOGWOOD)[int(rng.integers(0, 7))],
                x0 + u + 0.5,
                y0 + v + 0.5,
                many=int(rng.integers(5, 12)),
            )
        ):
            beds.append((v, u))
    for v, u in rng.permutation(
        np.argwhere(lawn & free & (inner > 2.5) & (db > 4) & (edge < -3) & (H < 0.35) & (taste > 0.985))
    )[:3]:
        put(SAPLING, x0 + u + 0.5, y0 + v + 0.5, rng.uniform(2.9, 4.4), 1.5)
    for v, u in rng.permutation(np.argwhere(soft & free & (H < 3)))[:900]:
        t = taste[v, u]
        if t < 0.46:
            grow(
                (PLUME, SHRUB, DOGWOOD, LILAC, BLOOM, PLUME, MOUND, SHRUB)[int(t / 0.46 * 7.99)],
                x0 + u + rng.random(),
                y0 + v + rng.random(),
                DREAM,
                1.12,
            )
    if not rows:
        return "", np.zeros((n, n), bool), np.zeros((n, n), bool)
    raw = np.array([r[:7] for r in rows], float)
    at = np.array([r[7:] for r in rows])
    kind = raw[:, 6].astype(int) & 31
    wide, deep = raw[:, 3] / 24, raw[:, 4] / 24
    turn = raw[:, 5] / 256 * 2 * np.pi
    long = np.isin(kind, (CEDAR, BOX, CLIMBER, PLANTER))
    stemmed = np.isin(kind, (SAPLING, WILLOW))
    keep = np.ones(len(rows), bool)
    if long.any():
        keep[long] = (
            np.min(
                [
                    clear.gap(
                        paths, at[long] + np.c_[np.cos(turn[long]), np.sin(turn[long])] * (wide[long] * e / 2)[:, None]
                    )
                    for e in (-1, -0.5, 0, 0.5, 1)
                ],
                0,
            )
            >= deep[long] / 2 + clear.GAP
        )
    at[~long], keep[~long] = clear.aside(
        paths, at[~long], np.where(stemmed, np.minimum(0.4, 0.1 + raw[:, 2] / 28 * 0.02), wide * 0.5)[~long]
    )
    uv = np.clip(np.floor(at - [x0, y0]).astype(int), 0, n - 1)
    inside = (at[:, 0] >= i * CELL) & (at[:, 0] < (i + 1) * CELL) & (at[:, 1] >= j * CELL) & (at[:, 1] < (j + 1) * CELL)
    if rail is not None:
        keep &= ~rail[uv[:, 1], uv[:, 0]]
    if decks is not None:
        keep &= ~decked(at, kind, wide, deep, turn, decks)
    if paving is not None:
        keep &= ~trodden(at, kind, wide, turn, raw[:, 6].astype(int) & 96 == DREAM, *paving)
    keep &= inside & (long | ~(tight | wet | road | steep)[uv[:, 1], uv[:, 0]])
    raw[:, 0] = np.minimum(65535, (at[:, 0] - i * CELL) * 512)
    raw[:, 1] = np.minimum(65535, (at[:, 1] - j * CELL) * 512)
    bed = np.zeros((n, n), np.uint8)
    soil = bed.copy()
    for (x, y), w, k, t, when in zip(at[keep], wide[keep], kind[keep], turn[keep], raw[keep, 6].astype(int) & 96):
        if k in (CLIMBER, SAPLING, WILLOW, PLANTER):
            continue
        u, v = x - x0, y - y0
        for m in (soil,) if when == DREAM else (soil, bed):
            if k in (CEDAR, BOX):
                cv2.line(
                    m,
                    (int(u - np.cos(t) * w / 2), int(v - np.sin(t) * w / 2)),
                    (int(u + np.cos(t) * w / 2), int(v + np.sin(t) * w / 2)),
                    1,
                    1,
                )
            else:
                cv2.circle(
                    m, (int(u * 16 - 8), int(v * 16 - 8)), int(max(1.0, w * 0.5 + 0.35) * 16), 1, -1, cv2.LINE_8, 4
                )
    return (
        base64.b64encode(np.array([tuple(r) for r in raw[keep]], ROW).tobytes()).decode(),
        (bed > 0) & ~tight & ~wet & (df > 1.5) & (edge < -0.6),
        (soil > 0) & ~wet & (df > 1.5),
    )


def decked(at, kind, wide, deep, turn, decks):
    long = np.isin(kind, (CEDAR, BOX, CLIMBER, PLANTER))
    way = np.c_[np.cos(turn), np.sin(turn)] * np.where(long, wide * 0.4, 0)[:, None]
    hit = np.zeros(len(at), bool)
    for e in (-1, 0, 1):
        hit[
            decks.query(shapely.points(at + way * e), predicate="dwithin", distance=np.where(long, deep, wide) / 2)[0]
        ] = True
    return hit


def trodden(at, kind, wide, turn, dream, walk, path):
    way = np.c_[np.cos(turn), np.sin(turn)] * np.where(np.isin(kind, (CEDAR, BOX)), wide * 0.4, 0)[:, None]
    on = lambda shape: np.any([shapely.contains_xy(shape, *(at + way * e).T) for e in (-1, 0, 1)], 0)
    return ~np.isin(kind, (CLIMBER, PLANTER)) & np.where(dream, on(path), on(walk))


def read(s):
    return np.frombuffer(base64.b64decode(s), ROW)
