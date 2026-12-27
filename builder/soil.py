import os
import sys
import time

import cv2
import numpy as np
import shapely
from land import CHUNK, HERE, PAD, heights, world
from scipy.ndimage import distance_transform_edt, median_filter

VERSION, REACH = 38, 168
WALL, ROOFED, CALM, SHORE, PIT, NEAR, RIM, BESIDE = 2.2, 1.5, 0.08, 1.3, 25, 15, 17, 4.5


def raster(polys, x0, y0, n):
    m = np.zeros((n, n), np.uint8)
    q = lambda c: np.round((np.asarray(c)[:, :2] - [x0, y0]) * 16).astype(np.int32)
    for p in polys:
        cv2.fillPoly(m, [q(r.coords) for r in (p.exterior, *p.interiors)], 1, shift=4)
    return m > 0


def away(m):
    return (
        cv2.distanceTransform((~m).astype(np.uint8), cv2.DIST_L2, 5) if m.any() else np.full(m.shape, 99.0, np.float32)
    )


CROSS = np.array([[0, 0.25, 0], [0.25, 0, 0.25], [0, 0.25, 0]], np.float32)


def fill(g, ok, turns=40):
    if ok.all() or not ok.any():
        return g.astype(np.float32)
    h, w = g.shape
    known = np.where(ok, g, 0).astype(np.float32)
    if min(h, w) < 9:
        out = np.full(g.shape, known.sum() / ok.sum(), np.float32)
    else:
        size = ((w + 1) // 2, (h + 1) // 2)
        pad = ((0, size[1] * 2 - h), (0, size[0] * 2 - w))
        q = lambda v: np.pad(v, pad, mode="edge").reshape(size[1], 2, size[0], 2).mean((1, 3))
        share = q(ok.astype(np.float32))
        half = np.where(share > 0, q(known) / np.maximum(share, 1e-6), 0)
        out = cv2.resize(fill(half, share > 0, turns), (size[0] * 2, size[1] * 2), interpolation=cv2.INTER_LINEAR)[
            :h, :w
        ]
    lost = (~ok).astype(np.float32)
    keep = np.where(ok, g, 0).astype(np.float32)
    out = keep + out * lost
    for _ in range(turns):
        out = keep + cv2.filter2D(out, -1, CROSS, borderType=cv2.BORDER_REPLICATE) * lost
    return out


def level(G, ok, built):
    g = fill(G, ok)
    side = ~ok & ~built & (away(built) <= WALL + 0.5)
    if not side.any() or not ok.any():
        return g
    far, (r, c) = distance_transform_edt(~ok, return_indices=True)
    side &= far <= WALL + 1.5
    most = 0.1 + 0.1 * far
    g = np.where(side, np.clip(g, G[r, c] - most, G[r, c] + most), g).astype(np.float32)
    return fill(g, ok | side)


def patch(x0, y0, n):
    G, S = (np.empty((n, n), np.float32) for _ in range(2))
    for a in range(x0 // CHUNK, (x0 + n - 1) // CHUNK + 1):
        for b in range(y0 // CHUNK, (y0 + n - 1) // CHUNK + 1):
            g, s = heights(a, b)
            c0, c1 = max(x0, a * CHUNK), min(x0 + n, (a + 1) * CHUNK)
            r0, r1 = max(y0, b * CHUNK), min(y0 + n, (b + 1) * CHUNK)
            to = np.s_[r0 - y0 : r1 - y0, c0 - x0 : c1 - x0]
            at = np.s_[r0 - b * CHUNK + PAD : r1 - b * CHUNK + PAD, c0 - a * CHUNK + PAD : c1 - a * CHUNK + PAD]
            G[to] = g[at]
            S[to] = s[at]
    return G, S


def bank(g, most=0.25, rise=1.0):
    y, x = np.gradient(cv2.GaussianBlur(g.astype(np.float32), (0, 0), 1.0))
    part, info = cv2.connectedComponentsWithStats(
        cv2.morphologyEx((np.hypot(x, y) > most).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3)))
    )[1:3]
    tall = np.array(
        [
            0,
            *(
                np.ptp(g[t : t + h, l : l + w][part[t : t + h, l : l + w] == k])
                for k, (l, t, w, h, _) in enumerate(info[1:], 1)
            ),
        ]
    )
    return tall[part] > rise


def roofs(G, S):
    calm = cv2.blur(np.abs(S - cv2.blur(S, (3, 3))), (3, 3)) < CALM
    flat = ((median_filter(S - G, 3) > ROOFED) & calm).astype(np.uint8)
    return cv2.dilate(cv2.morphologyEx(flat, cv2.MORPH_OPEN, np.ones((5, 5))), np.ones((5, 5))) > 0


def pits(G, S, built):
    drop = cv2.morphologyEx(G, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (PIT, PIT))) - G
    deep = ((drop > 0.5) & (S - G > 1.0) & (away(built) < NEAR)).astype(np.uint8)
    if not deep.any():
        return deep > 0
    pit = (cv2.dilate(deep, np.ones((7, 7))) > 0) & (drop > 0.08)
    ring = cv2.dilate(deep, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (RIM, RIM))) > 0
    return pit | ring & (fill(G, ~(ring | pit | (away(built) <= WALL))) - G > 0.2)


def guessed(G, S, built, ok):
    beside = (away(built) <= BESIDE) & ok & (cv2.erode((S - G).astype(np.float32), np.ones((3, 3))) > 1.0)
    return beside & (abs(fill(G, ok & (away(built) > BESIDE)) - G) > 0.25) if beside.any() else beside


def trusted(G, S, built, decks=np.False_, track=np.False_, ramp=np.False_):
    track = track | ramp
    ok = (away(built) > WALL) & (away(roofs(G, S) & ~decks) > WALL) & ~(pits(G, S, built) & ~track)
    return ok & ~(guessed(G, S, built, ok) & ~decks & ~track) | ramp & ~built


def below(box):
    import bridges

    L, Lt = world()[2:4]
    _, Q, QT = bridges.feet()
    out = []
    for k in Lt.query(box, predicate="intersects"):
        l, t = L[k]
        over = [Q[o].buffer(2.0) for o in QT.query(l, predicate="intersects")] if bridges.under(l, t) else []
        if not over:
            continue
        part = l.intersection(shapely.unary_union(over)).difference(bridges.carried())
        out += [
            (l, s, bridges.wide(t)[0] / 2 + 1.5)
            for s in getattr(part, "geoms", [part])
            if s.geom_type == "LineString" and s.length > 9
        ]
    return out


def through(g, lost, ways, x0, y0):
    n = g.shape[0]
    high = lambda p: float(g[int(np.clip(p[1] - y0, 0, n - 1)), int(np.clip(p[0] - x0, 0, n - 1))])
    for l, s, half in ways:
        a, b = sorted(l.project(shapely.Point(s.coords[e])) for e in (0, -1))
        a, b = max(0, a - 2), min(l.length, b + 2)
        za, zb = (high(l.interpolate(d).coords[0]) for d in (a, b))
        u0, v0, u1, v1 = s.buffer(half).bounds
        c0, c1, r0, r1 = max(0, int(u0 - x0)), min(n, int(u1 - x0) + 1), max(0, int(v0 - y0)), min(n, int(v1 - y0) + 1)
        if c1 <= c0 or r1 <= r0:
            continue
        X, Y = np.meshgrid(np.arange(c0, c1) + x0 + 0.5, np.arange(r0, r1) + y0 + 0.5)
        p = shapely.points(X, Y)
        on = lost[r0:r1, c0:c1] & (shapely.distance(s, p) < half)
        if on.any():
            g[r0:r1, c0:c1][on] = np.interp(shapely.line_locate_point(l, p[on]), [a, b], [za, zb])
    return g


def paved(spines, x0, y0, n, z=None):
    """The width of the streets; with z, a list of heights per street, a map of those heights instead, NaN beside them."""
    m = np.zeros((n, n), np.uint8) if z is None else np.full((n, n), np.nan, np.float32)
    for o, p in enumerate(spines):
        a, b = p["at"] + p["normal"] * p["left"][:, None], p["at"] - p["normal"] * p["right"][:, None]
        for u in np.flatnonzero((p["place"][:-1] == 0) & (p["place"][1:] == 0)):
            cv2.fillConvexPoly(
                m,
                np.round((np.array([a[u], a[u + 1], b[u + 1], b[u]]) - [x0, y0]) * 16 - 8).astype(np.int32),
                1 if z is None else float(z[o][u]),
                shift=4,
            )
    return m > 0 if z is None else m


def driven(z, at, most=0.18, least=0.5):
    """Which points of a street the laser may set. Where it falls away faster than a car can drive, it saw a cellar, a stream or the street below."""
    z = median_filter(z, 5, mode="nearest")
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(at, axis=0).T))]
    return (z - abs(d[:, None] - d) * most).max(1) - z <= least


def opened(spines, G, S, x0, y0):
    """Where a street proves that a hollow is real: a street with traffic wherever a car could drive the slope, a drive or a path only under open sky, because those also run over covered pits. A pit at the edge of a street, more than 1 m below its middle, is none of its width."""
    n = G.shape[0]
    sky = cv2.morphologyEx((S - G < 0.8).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5))) > 0
    streets, middle, drives = [], [], []
    for p in spines:
        c, r = np.floor(p["at"] - [x0, y0]).astype(int).T
        k = np.flatnonzero((c >= 0) & (r >= 0) & (c < n) & (r < n))
        place = np.array(p["place"])
        z = np.full(len(place), np.inf)
        if len(k):
            place[k[~driven(G[r[k], c[k]], p["at"][k], 0.3 if p["small"] else 0.18)]] = 9
            z = np.interp(np.arange(len(place)), k, median_filter(G[r[k], c[k]], 5, mode="nearest"))
        if p["small"]:
            drives.append({**p, "place": place})
        else:
            streets.append({**p, "place": place})
            middle.append(z)
    return (G > paved(streets, x0, y0, n, middle) - 1) | paved(drives, x0, y0, n) & sky


def shape(x0, y0, n):
    import bridges
    import roads
    import trains

    import under
    import water

    P, T, *_ = world()
    box = shapely.box(x0, y0, x0 + n, y0 + n)
    G, S = patch(x0, y0, n)
    built = raster([P[k][1] for k in T.query(box, predicate="intersects")], x0, y0, n)
    pond = water.inside(x0, y0, n)
    _, Q, QT = bridges.feet()
    decks = raster([Q[k] for k in QT.query(box, predicate="intersects")], x0, y0, n)
    ways = below(box)
    W, WT = roads.spines()
    street = opened([W[k] for k in WT.query(box, predicate="intersects")], G, S, x0, y0) & ~decks & ~built
    lost = (
        decks
        & (S - G < bridges.SOLID)
        & (raster([s.buffer(h, cap_style="flat") for _, s, h in ways], x0, y0, n) | (away(pond) < SHORE))
    )
    g = level(
        G,
        trusted(
            G,
            S,
            built,
            cv2.dilate(decks.astype(np.uint8), np.ones((7, 7))) > 0,
            trains.bed(x0, y0, n) | street,
            raster(
                [
                    q
                    for q in shapely.get_parts(under.seen().intersection(box))
                    if q.geom_type == "Polygon" and not q.is_empty
                ],
                x0,
                y0,
                n,
            )
            & ~decks,
        )
        & (away(pond) > SHORE)
        & ~lost,
        built,
    )
    g = through(cv2.GaussianBlur(g, (7, 7), 0.9), lost, ways, x0, y0)
    lev = water.grid(x0, y0, n, pond)
    if pond.any():
        gone = pond & np.isnan(lev)
        lev[gone] = G[gone]
    return water.meet(roads.graded(g, x0, y0, pond), x0, y0, pond).astype(np.float32), lev


KEEP = {}


def kept(name, make, many=14):
    if name not in KEEP:
        KEEP[name] = make()
        if len(KEEP) > many:
            KEEP.pop(next(iter(KEEP)))
    return KEEP[name]


def bare(a, b):
    def make():
        f = HERE / f"cache/soil{VERSION}_{a}_{b}.npz"
        if not f.exists():
            g, lev = (
                v[REACH:-REACH, REACH:-REACH]
                for v in shape(a * CHUNK - PAD - REACH, b * CHUNK - PAD - REACH, CHUNK + 2 * (PAD + REACH))
            )
            k = HERE / f"cache/tmp_soil_{os.getpid()}_{a}_{b}.npz"
            np.savez_compressed(
                k,
                g=np.round(g * 100).astype(np.int32),
                lev=np.nan_to_num(np.round(lev * 100), nan=-1e6).astype(np.int32),
            )
            os.replace(k, f)
        with np.load(f) as z:
            g, lev = z["g"].astype(np.float32) / 100, z["lev"].astype(np.float32) / 100
        lev[lev < -999] = np.nan
        return g, lev

    return kept(("bare", a, b), make)


def roofed(g, x0, y0):
    import bridges

    n = g.shape[0]
    B, D, T = bridges.cover()
    out = g.copy()
    for k in T.query(shapely.box(x0, y0, x0 + n, y0 + n), predicate="intersects"):
        on = raster([D[k]], x0 - 3, y0 - 3, n + 6)
        edge = cv2.distanceTransform(on.astype(np.uint8), cv2.DIST_L2, 3)[3:-3, 3:-3]
        r, c = np.nonzero(on[3:-3, 3:-3])
        z = bridges.high(B[k]["grid"], np.c_[c + x0 + 0.5, r + y0 + 0.5])
        rim = edge[r, c] < 2
        out[r, c] = np.minimum(out[r, c], z - np.where(rim, 0.06, 0.15))
    return out


def chunk(a, b):
    def make():
        g, lev = bare(a, b)
        return roofed(g, a * CHUNK - PAD, b * CHUNK - PAD), heights(a, b)[1], lev

    return kept(("whole", a, b), make)


def span(x, y, w, h):
    out = np.empty((2, h, w), np.float32)
    for a in range(x // CHUNK, (x + w - 1) // CHUNK + 1):
        for b in range(y // CHUNK, (y + h - 1) // CHUNK + 1):
            x0, x1, y0, y1 = (
                max(x, a * CHUNK),
                min(x + w, (a + 1) * CHUNK),
                max(y, b * CHUNK),
                min(y + h, (b + 1) * CHUNK),
            )
            u, v = x0 - a * CHUNK + PAD, y0 - b * CHUNK + PAD
            for k, z in enumerate(chunk(a, b)[:2]):
                out[k, y0 - y : y1 - y, x0 - x : x1 - x] = z[v : v + y1 - y0, u : u + x1 - x0]
    return out


def grid2(p, read):
    p = np.asarray(p, float).reshape(-1, 2)
    out = np.empty(len(p))
    at = np.floor(p / CHUNK).astype(int)
    for q in np.unique(at, axis=0):
        k = (at == q).all(1)
        g = read(*map(int, q))[0][PAD : PAD + CHUNK + 2 : 2, PAD : PAD + CHUNK + 2 : 2]
        u = (p[k] - q * CHUNK) / 2
        a = np.clip(u.astype(int), 0, CHUNK // 2 - 1)
        f = u - a
        r, c = a[:, 1], a[:, 0]
        out[k] = (g[r, c] * (1 - f[:, 0]) + g[r, c + 1] * f[:, 0]) * (1 - f[:, 1]) + (
            g[r + 1, c] * (1 - f[:, 0]) + g[r + 1, c + 1] * f[:, 0]
        ) * f[:, 1]
    return out


def drawn(p):
    return grid2(p, chunk)


def standing(p):
    return grid2(p, bare)


def floors(a, b, most=0.25, least=3.0):
    a, b = np.asarray(a, float), np.asarray(b, float)
    long = float(np.hypot(*(b - a)))
    u = (b - a) / long
    d = np.linspace(0, long, max(2, int(long * 2) + 1))
    line = a + u * d[:, None]
    run, under = drawn(np.r_[line + np.array([u[1], -u[0]]) * 0.6, line]).reshape(2, -1)
    lowest = lambda p, q: float(np.minimum(run, under)[(d >= p - 0.5) & (d <= q + 0.5)].min())
    for parts in range(1, max(1, int(long / least)) + 1):
        cut = np.linspace(0, long, parts + 1)
        step = [np.r_[np.interp([p, q], d, run), run[(d > p) & (d < q)]] for p, q in zip(cut, cut[1:])]
        if all(np.ptp(s) <= most for s in step):
            break
    return [
        (a + u * p, a + u * q, float(s.max()), bool(np.ptp(s) > most), lowest(p, q))
        for p, q, s in zip(cut, cut[1:], step)
    ]


if __name__ == "__main__":
    t = time.time()
    g, s, lev = chunk(int(sys.argv[1]), int(sys.argv[2]))
    print(
        "soil",
        g.shape,
        round(time.time() - t, 1),
        "s",
        g.min(),
        g.max(),
        "water",
        round(float(np.isfinite(lev).mean()), 2),
    )
