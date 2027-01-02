import base64
import json
import os
import time

import cv2
import numpy as np
import shapely
from scipy.ndimage import gaussian_filter, maximum_filter, median_filter

import bridges
import bushes
import clear
import roads
import shops
import soil
import things
import trains
import water
import yards
from home import HERE
from land import CELL, CHUNK, MX, MY, PAD, get, lawns, species, world
from under import taken

f4 = lambda a: base64.b64encode(np.asarray(a, "<f4").tobytes()).decode()
from scipy.ndimage import distance_transform_edt


def raster(polys, x0, y0, n, s, lines=()):
    m = np.zeros((n, n), np.uint8)
    q = lambda c: np.round((np.asarray(c)[:, :2] - [x0, y0]) / s * 16).astype(np.int32)
    for p in polys:
        cv2.fillPoly(m, [q(r.coords) for r in (p.exterior, *p.interiors)], 1, shift=4)
    for l in lines:
        cv2.polylines(m, [q(l)], False, 1, 1, shift=4)
    return m > 0


def build(i, j):
    f = HERE / f"cache/t34_{i}_{j}.json"
    f = HERE / f"cache/{os.environ['BLOCKS']}_{i}_{j}.json" if "BLOCKS" in os.environ else f
    if f.exists():
        return f.read_bytes()
    t0 = time.time()
    a, b = i // 4, j // 4
    g, s, lev = soil.chunk(a, b)
    ox, oy = (i - a * 4) * CELL + PAD, (j - b * 4) * CELL + PAD
    M = PAD - 2
    g2 = g[oy - M : oy + CELL + M, ox - M : ox + CELL + M]
    H = median_filter(s[oy - M : oy + CELL + M, ox - M : ox + CELL + M] - g2, 3)
    n = CELL + 2 * M
    x0, y0 = i * CELL - M, j * CELL - M
    at = lambda x, y: float(g3[int(np.clip(y - y0, 0, n - 1)), int(np.clip(x - x0, 0, n - 1))])
    P, T, L, Lt, W, Wt = world()
    box = shapely.box(x0, y0, x0 + n, y0 + n)
    near = [P[k] for k in T.query(box, predicate="intersects")]
    cell = shapely.box(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL)
    pond = water.inside(x0, y0, n)
    lambda m: (
        cv2.distanceTransform((~m).astype(np.uint8), cv2.DIST_L2, 5) if m.any() else np.full((n, n), 99.0, np.float32)
    )
    g3 = g2.copy()
    lev2 = lev[oy - M : oy + CELL + M, ox - M : ox + CELL + M]
    mine = [
        (o, p, t)
        for o, p, t in near
        if i * CELL <= p.centroid.x < (i + 1) * CELL and j * CELL <= p.centroid.y < (j + 1) * CELL
    ]
    walls, roofs, own, feet, low = [], [], [], [], []
    for o, p, t in mine:
        x1, y1, x2, y2 = p.bounds
        u0, v0 = int(x1 - a * CHUNK + PAD) - 2, int(y1 - b * CHUNK + PAD) - 2
        w, h = int(x2 - x1) + 6, int(y2 - y1) + 6
        big = shapely.box(x1, y1, x2, y2)
        ok = True
        bx, by = a * CHUNK - PAD + u0, b * CHUNK - PAD + v0
        if ok:
            GG, SS = (
                (g[v0 : v0 + h, u0 : u0 + w], s[v0 : v0 + h, u0 : u0 + w])
                if u0 >= 0 and v0 >= 0 and u0 + w <= g.shape[1] and v0 + h <= g.shape[0]
                else soil.span(bx, by, w, h)
            )
            HH = median_filter(SS - GG, 3)
            m = raster([p], bx, by, max(w, h), 1)[:h, :w]
            core = cv2.erode(m.astype(np.uint8), np.ones((3, 3))) > 0
            core = core if core.sum() > 12 else m
            hs = HH[core & (HH > 2.4)]
        else:
            hs = np.zeros(0)
        ring = (
            (cv2.dilate(m.astype(np.uint8), np.ones((9, 9))) > 0)
            & ~(cv2.dilate(m.astype(np.uint8), np.ones((5, 5))) > 0)
            if ok
            else None
        )
        street = float(np.median(GG[ring])) if ok and ring.any() else None
        lev = float(t.get("building:levels") or 0)
        base = (
            street
            if street is not None
            else at(p.centroid.x, p.centroid.y)
            if not ok or not m.any()
            else float(np.percentile(GG[m], 15))
        )
        if len(hs) < 8:
            lv = [max(3.2, lev * 3.3)]
        else:
            HH = HH + GG - base
            hs = np.maximum(HH[core & (HH - GG + base > 2.4)], 2.6)
            hist = np.convolve(np.bincount(hs.astype(int).clip(0, 199), minlength=200), [1, 1, 1], "same")
            lv = []
            for k in np.argsort(-hist):
                if hist[k] < max(24, 0.07 * len(hs)):
                    break
                if all(abs(k - l) >= 4 for l in lv):
                    lv.append(int(k))
            lv = sorted(lv) or [int(np.median(hs))]
            lv = [float(np.median(hs[np.abs(hs - l - 0.5) < 2])) for l in lv]
        own += [o] * (o not in own)
        bi = own.index(o)

        def put(q, z0, z1):
            q = shapely.geometry.polygon.orient(q, 1.0)
            for c in (np.array(r.coords) for r in (q.exterior, *q.interiors)):
                for k in range(len(c) - 1):
                    if np.hypot(*(c[k + 1] - c[k])) <= 0.25:
                        continue
                    if z0:
                        walls.append([*c[k], *c[k + 1], z0, z1, base, bi])
                        feet.append([-99, 0])
                        low.append(z0)
                        continue
                    for q0, (a0, a1, foot, steep, least) in enumerate(soil.floors(c[k], c[k + 1])):
                        walls.append([*a0, *a1, z0, z1, base, bi])
                        feet.append([foot - base, -1 - q0 if steep else q0])
                        low.append(least - base)
            for tr in shapely.constrained_delaunay_triangles(q).geoms:
                roofs.append(
                    [*np.array(shapely.geometry.polygon.orient(tr, 1.0).exterior.coords)[:3].ravel(), z1, base, bi]
                )

        put(p, 0, lv[0])
        for lo, hi in zip(lv[:-1], lv[1:]):
            k = (HH > (lo + hi) / 2) & m
            k = cv2.resize(k.astype(np.uint8), None, fx=4, fy=4, interpolation=cv2.INTER_NEAREST)
            k = cv2.morphologyEx(
                cv2.morphologyEx(k, cv2.MORPH_OPEN, np.ones((13, 13))), cv2.MORPH_CLOSE, np.ones((13, 13))
            )
            for c in cv2.findContours(k, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
                if len(c) < 8:
                    continue
                cut = shapely.Polygon((c[:, 0] + 0.5) / 4 + [bx, by]).buffer(0).simplify(1.2).intersection(p)
                for q in getattr(cut, "geoms", [cut]):
                    if q.geom_type == "Polygon" and q.area > 24:
                        put(q, lo, hi)
    solid = raster([p.buffer(1.6) for _, p, _ in near for p in getattr(p.buffer(1.6), "geoms", [p])], x0, y0, n, 1)
    tight = raster([p for _, p, _ in near], x0, y0, n, 1)
    wet = pond & ~tight
    ways = [L[k] for k in Lt.query(box, predicate="intersects")]
    car = [
        l
        for l, t in ways
        if t["highway"] not in ("footway", "path", "cycleway", "steps", "service", "pedestrian", "corridor", "elevator")
    ]
    foot = [l for l, t in ways if t["highway"] in ("footway", "path", "cycleway", "pedestrian")]
    dist = lambda ls: (
        cv2.distanceTransform((~raster([], x0, y0, n, 1, [l.coords for l in ls])).astype(np.uint8), cv2.DIST_L2, 5)
        if ls
        else np.full((n, n), 60.0, np.float32)
    )
    over = [l for l, t in ways if t.get("bridge") not in (None, "no")]
    under = dist(over) < 15 if over else np.zeros((n, n), bool)
    db = cv2.distanceTransform((~tight).astype(np.uint8), cv2.DIST_L2, 5)
    dc, df = dist([l for l in car if l not in over] if over else car), dist(foot)
    hv = gaussian_filter(np.where(solid, 0, H), 0.9)
    rough = np.sqrt(np.maximum(gaussian_filter(H**2, 1.5) - gaussian_filter(H, 1.5) ** 2, 0))
    top = (hv == maximum_filter(hv, 7)) & (hv > 3.6) & (hv < 32) & (rough > 0.45) & ~solid & ~wet & ~under
    trees = []
    for v, u in zip(*np.where(top)):
        X, Y = x0 + u + 0.5, y0 + v + 0.5
        if i * CELL <= X < (i + 1) * CELL and j * CELL <= Y < (j + 1) * CELL:
            trees.append([X, Y, g3[v, u], hv[v, u], np.clip(hv[v, u] * 0.32, 1.6, 5.5), 0])
    SP, SK, SG = species()
    seen1 = np.array([t[:2] for t in trees]) if trees else np.zeros((0, 2))
    for k in SP.query_ball_point([(i + 0.5) * CELL, (j + 0.5) * CELL], CELL * 0.75):
        X, Y = SP.data[k]
        c, r = int(X - x0), int(Y - y0)
        if (
            not (i * CELL <= X < (i + 1) * CELL and j * CELL <= Y < (j + 1) * CELL)
            or tight[r, c]
            or wet[r, c]
            or len(seen1)
            and np.hypot(*(seen1 - [X, Y]).T).min() < 4.2
        ):
            continue
        h = clear.grown(X, Y, SG[k], float(hv[max(0, r - 1) : r + 2, max(0, c - 1) : c + 2].max()))
        trees.append([X, Y, g3[r, c], h, h * 0.31, 0])
    rng = np.random.default_rng((i + 500) * 1000 + j + 500)
    have = np.array([t[:2] for t in trees]) if trees else np.zeros((0, 2))
    for l in car:
        for d in np.arange(4, l.length - 3, 8.5):
            for sd in (-1, 1):
                q = l.interpolate(d + rng.uniform(-1.5, 1.5))
                q2 = l.interpolate(min(l.length, d + 2))
                v = np.array([q2.x - q.x, q2.y - q.y])
                v /= np.hypot(*v) + 1e-6
                X, Y = q.x - v[1] * sd * rng.uniform(3.6, 5.2), q.y + v[0] * sd * rng.uniform(3.6, 5.2)
                if not (i * CELL <= X < (i + 1) * CELL and j * CELL <= Y < (j + 1) * CELL):
                    continue
                c, r = int(X - x0), int(Y - y0)
                if (
                    solid[r, c]
                    or wet[r, c]
                    or dc[r, c] < 3
                    or rng.random() < 0.18
                    or (len(have) and np.hypot(*(have - [X, Y]).T).min() < 5)
                ):
                    continue
                h = rng.uniform(5, 11)
                trees.append([X, Y, g3[r, c], h, h * rng.uniform(0.27, 0.4), 1])
                have = np.vstack([have, [X, Y]])
    links = []
    for l in car:
        if l.length < 40:
            continue
        d = rng.uniform(18, 40)
        while d < l.length - 15:
            q = l.interpolate(d)
            q2 = l.interpolate(d + 1)
            v = np.array([q2.x - q.x, q2.y - q.y])
            v /= np.hypot(*v) + 1e-6
            d += rng.uniform(55, 110)
            if not (i * CELL <= q.x < (i + 1) * CELL and j * CELL <= q.y < (j + 1) * CELL):
                continue
            ends = []
            for sd in (-1, 1):
                w2 = np.array([-v[1], v[0]]) * sd
                ray = shapely.LineString([(q.x, q.y), (q.x + w2[0] * 19, q.y + w2[1] * 19)])
                hit = None
                for o, p2, t in near:
                    if p2.intersects(ray):
                        z = ray.intersection(p2.exterior)
                        if z.is_empty:
                            continue
                        dd = shapely.Point(q.x, q.y).distance(z)
                        if hit is None or dd < hit[0]:
                            hit = (dd, p2)
                if hit is None or hit[0] < 4:
                    break
                inside = raster([hit[1]], x0, y0, n, 1)
                if not inside.any():
                    break
                hgt = float(np.percentile(H[inside], 60))
                ends.append((hit[0], w2, hgt))
            if len(ends) < 2 or min(e[2] for e in ends) < 11.5:
                continue
            A = np.array([q.x, q.y]) + ends[0][1] * (ends[0][0] + 0.6)
            B = np.array([q.x, q.y]) + ends[1][1] * (ends[1][0] + 0.6)
            links.append(
                [*A, *B, rng.uniform(6.5, 10.5), at(q.x, q.y), 7.4, 7.4 + 3.3 * rng.integers(1, 3), rng.uniform(0, 97)]
            )
    wild = (db > 7) & (dc > 7.5) & (df > 2.5) & ~wet & ~under
    clump = gaussian_filter(rng.random((n, n)), 7)
    clump = (clump - clump.mean()) / (clump.std() + 1e-6)
    for v, u in rng.integers(M, M + CELL, (420, 2)):
        X, Y = x0 + u + rng.random(), y0 + v + rng.random()
        if not wild[v, u] or clump[v, u] < 0.35 or (len(have) and np.hypot(*(have - [X, Y]).T).min() < 4.6):
            continue
        h = rng.uniform(5, 15)
        trees.append([X, Y, g3[v, u], h, h * rng.uniform(0.26, 0.36), 1])
        have = np.vstack([have, [X, Y]])
    rail = trains.clear(x0, y0, n)
    bush = []
    soft = (db > 1.6) & (dc > 3.1) & (df > 1.5) & ~wet & ~under & ~rail & ((db > 4.2) | (dc < 6.5))
    for v, u in rng.integers(M, M + CELL, (2600, 2)):
        if soft[v, u] and (clump[v, u] > -0.7):
            bush.append(
                [
                    x0 + u + rng.random(),
                    y0 + v + rng.random(),
                    g3[v, u],
                    rng.uniform(0.5, 1.25) * (1.35 if clump[v, u] > 0.8 else 1),
                ]
            )
    big = lambda m: cv2.resize(m.astype(np.float32), None, fx=2, fy=2, interpolation=cv2.INTER_LINEAR) > 0.5

    def sdf(m):
        m = big(m)
        a = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5) - cv2.distanceTransform(
            (~m).astype(np.uint8), cv2.DIST_L2, 5
        )
        return cv2.GaussianBlur(np.clip(128 + a * 0.5 * 16, 0, 255).astype(np.float32), (0, 0), 1.1)

    fineway = roads.far(
        roads.trails(
            *(
                roads.wide(i, j, k, roads.mapped).intersection(shapely.box(x0 - 16, y0 - 16, x0 + n + 16, y0 + n + 16))
                for k in (2, 1)
            ),
            foot,
            [l for l in car if l not in over],
        ),
        x0,
        y0,
        n,
    )
    way = np.clip(128 - fineway * 16, 0, 255)
    c2 = slice(2 * M, 2 * (M + CELL))
    c = slice(M, M + CELL)
    apron = np.clip(128 + cv2.resize((np.where(tight, 8, 3.4 - db)).astype(np.float32), None, fx=2, fy=2) * 16, 0, 255)
    mask = np.dstack([way[c2, c2], apron[c2, c2], np.minimum(water.mask(cell), 255 - sdf(tight)[c2, c2])]).astype(
        np.uint8
    )
    ok, png = cv2.imencode(".png", mask[..., ::-1])
    gz = g3[M : M + CELL + 1 : 2, M : M + CELL + 1 : 2]
    edge = np.minimum(roads.edge(i, j, x0, y0, n), db - 0.6)
    G1, GT = lawns()
    photo = air(i, j)
    steps = [l for l, t in ways if t["highway"] == "steps"]
    bank = soil.bank(g3) & ~tight & (df > 1.5) & (edge < -0.6) & (dist(steps) > 2)
    turf = (
        raster([G1[k] for k in GT.query(box, predicate="intersects")], x0, y0, n, 1) | bushes.turf(H, tight, photo)
    ) & ~tight & (df > 1.5) & (edge < -0.6) | bank
    tracks = [l for l, w, k, _ in things.lanes(box)]
    busy = (edge > -0.9) | (dist(tracks) < 1.9 if tracks else False) | tight | wet
    gone, (gv, gu) = distance_transform_edt(busy, return_indices=True)

    def aside(x, y, far):
        v, u = int(np.clip(y - y0, 0, n - 1)), int(np.clip(x - x0, 0, n - 1))
        return (x, y) if not busy[v, u] else (x0 + gu[v, u] + 0.5, y0 + gv[v, u] + 0.5) if gone[v, u] <= far else None

    for t in trees:
        if t[5] == 0:
            q = aside(t[0], t[1], 5.5)
            if q:
                t[0], t[1] = q
                t[2] = g3[int(np.clip(q[1] - y0, 0, n - 1)), int(np.clip(q[0] - x0, 0, n - 1))]
            else:
                t[5] = 1
    MARKS = [(m["mx"], m["my"], m["r"] + 5) for m in json.loads((HERE / "page/models/index.json").read_text())]
    trees = [t for t in trees if t[5] == 0 or not any((t[0] - x) ** 2 + (t[1] - y) ** 2 < r * r for x, y, r in MARKS)]
    bush = [b for b in bush if not any((b[0] - x) ** 2 + (b[1] - y) ** 2 < r * r for x, y, r in MARKS)]
    trees = [
        t
        for t in water.standing(trees, i, j)
        if not rail[int(np.clip(t[1] - y0, 0, n - 1)), int(np.clip(t[0] - x0, 0, n - 1))]
    ]
    if trees:
        far = taken().query(shapely.points(np.array([t[:2] for t in trees])), predicate="dwithin", distance=1.5)[0]
        bad = set(far.tolist())
        trees = [t for k, t in enumerate(trees) if k not in bad]
    walks = clear.paved(i, j, way, x0, y0)
    trees = roads.free(clear.trees(trees, walks, i, j, tight | wet, edge > -0.9, x0, y0, g3), i, j)
    trees, pits = roads.footed(trees, i, j, roads.grain(i, j))
    trees, isles = yards.rooted(trees, i, j, roads.grain(i, j))
    drive = roads.coded(roads.sheet(i, j, 1, holes=shapely.unary_union(isles) if isles else None))
    ok, png3 = cv2.imencode(
        ".png", roads.coded(roads.sheet(i, j, 2, holes=shapely.unary_union(pits) if pits else None), 64)
    )
    bush = clear.scatter(bush, shapely.union(walks, roads.paving(i, j, 0)[1]), i * CELL, j * CELL)
    if trees:
        for t, z in zip(trees, soil.drawn([t[:2] for t in trees])):
            t[2] = float(z)
    sort = np.zeros(len(trees))
    if trees:
        d1, k1 = SP.query(np.array([t[:2] for t in trees]), distance_upper_bound=5.5)
        hit1 = np.isfinite(d1) & (np.array([t[5] for t in trees]) == 0)
        sort[hit1] = SK[k1[hit1]]
        sort = clear.kin([t[:2] for t in trees], sort, [t[5] == 0 for t in trees], SP.data, SK)
    A, AT = things.spots()
    stuff = []
    for k in AT.query(cell):
        x, y, kind, turn, cap, sd = A[k]
        if i * CELL <= x < (i + 1) * CELL and j * CELL <= y < (j + 1) * CELL and not (tight[int(y - y0), int(x - x0)]):
            up = bridges.top(x, y)
            if up is None and kind in (0, 1, 2, 3, 7, 11):
                x, y = aside(x, y, 4.0) or (x, y)
            if up is None:
                stuff.append([x, y, float(soil.drawn([x, y])[0]), kind, turn, cap, sd])
            elif not up[1]:
                stuff.append([x, y, up[0] + 0.06, kind, turn, cap, sd])
    paths = roads.lanes(i, j, bridges.top) + roads.tracks(i, j, things.lanes(box), edge, x0, y0, bridges.top)
    pool, poolat = water.pool(cell)
    shore = water.shore(cell)
    doors = water.gates(cell)
    lv3 = lev2[M : M + CELL + 1 : 2, M : M + CELL + 1 : 2] if pond[c, c].any() else None
    signs = []
    base0 = [r for r in walls if r[4] == 0]
    if base0:
        R0 = np.array([r[:6] + [r[6] + f[0], f[0]] for r, f in zip(walls, feet) if r[4] == 0])
        RT0 = shapely.STRtree(shapely.linestrings(R0[:, :4].reshape(-1, 2, 2)))
        for ax, ay, bx, by, name, sort1 in shops.shops():
            m0 = shapely.Point((ax + bx) / 2, (ay + by) / 2)
            if not box.contains(m0) or roads.bored()[1].distance(m0) < 1.5:
                continue
            near3 = [k for k in RT0.query(m0, predicate="dwithin", distance=0.6)]
            if near3:
                r = R0[
                    max(near3, key=lambda k: abs((R0[k][2] - R0[k][0]) * (bx - ax) + (R0[k][3] - R0[k][1]) * (by - ay)))
                ]
                signs.append([ax, ay, bx, by, round(float(r[6]), 2), round(float(r[5] - r[7]), 2), name, sort1])
    shrubs, bed, loose = bushes.sown(
        i, j, x0, y0, H, tight, wet, edge, df, soft, trees, near, photo, walks, g3, M, rail, roads.paving(i, j), taken()
    )
    bed = bed | raster(pits + isles, x0, y0, n, 1) if pits + isles else bed
    ok, png2 = cv2.imencode(
        ".png", np.dstack([bushes.rim(sdf(loose | bank))[c2, c2], bushes.rim(sdf(turf | bed))[c2, c2], drive])
    )
    out = json.dumps(
        {
            "pond": f4(pool),
            "pondIndex": f4(poolat),
            "shore": f4(shore),
            "locks": doors,
            "lane": f4(water.lane(cell)),
            "levels": f4(lv3) if lv3 is not None else "",
            "signs": signs,
            "grain": roads.grain(i, j),
            "pave": "data:image/png;base64," + base64.b64encode(png3).decode(),
            "marks": base64.b64encode(roads.marks(i, j)).decode(),
            "i": i,
            "j": j,
            "walls": f4(walls),
            "feet": f4(feet),
            "low": f4(low),
            "roofs": f4(roofs),
            "own": own,
            "trees": f4(trees),
            "sort": f4(sort),
            "links": f4(links),
            "scatter": bushes.scatter(bush, i * CELL, j * CELL),
            "shrubs": water.gaps(shrubs, i, j),
            "things": f4(stuff),
            "paths": f4(paths),
            "ground": f4(gz),
            "n": gz.shape[0],
            "mask": "data:image/png;base64," + base64.b64encode(png).decode(),
            "drive": "data:image/png;base64," + base64.b64encode(png2).decode(),
            "solid": base64.b64encode(np.packbits(tight[c, c])).decode(),
            "tops": base64.b64encode(
                np.where(tight, np.clip(maximum_filter(H, 3), 3, 250), 0)[c, c].astype(np.uint8)
            ).decode(),
            "ms": round((time.time() - t0) * 1000),
        }
    ).encode()
    k = HERE / f"cache/tmp_{os.getpid()}_{i}_{j}"
    k.write_bytes(out)
    os.replace(k, f)
    return out


def air(i, j):
    f = HERE / f"cache/a_{i}_{j}.jpg"
    if not f.exists():
        e, n = MX + i * CELL, MY + j * CELL
        d = get(
            f"https://maps.ottawa.ca/arcgis/rest/services/Basemap_Imagery_2022/MapServer/export?bbox={e},{n},{e + CELL},{n + CELL}&bboxSR=2959&imageSR=2959&size=1024,1024&format=jpg&f=image"
        )
        if d[:2] != b"\xff\xd8":
            raise ValueError("no picture")
        f.write_bytes(d)
    return f.read_bytes()


if __name__ == "__main__":
    for i, j in ((0, 0), (-1, 0), (3, 4)):
        t = time.time()
        d = json.loads(build(i, j))
        w = np.frombuffer(base64.b64decode(d["walls"]), "<f4").reshape(-1, 8)
        tr = np.frombuffer(base64.b64decode(d["trees"]), "<f4").reshape(-1, 6)
        print(
            (i, j),
            round(time.time() - t, 2),
            "s",
            len(d["own"]),
            "buildings",
            len(w),
            "walls, tallest",
            w[:, 5].max() if len(w) else 0,
            "trees real",
            int((tr[:, 5] == 0).sum()),
            "new",
            int((tr[:, 5] == 1).sum()),
            len(json.dumps(d)) // 1000,
            "kB",
        )
