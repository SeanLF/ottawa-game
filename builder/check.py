import base64
import collections
import functools
import json
import os
import pathlib
import re
import sys
import tempfile
import time
from concurrent.futures import ProcessPoolExecutor

import bridges
import cv2
import numpy as np
import shapely
import soil
from land import CELL, CHUNK, HERE, PAD, heights, world
from scipy.ndimage import distance_transform_edt, gaussian_filter1d
from scipy.spatial import cKDTree

import water

THICK, PARAPET, FALL, STEP, REACH, HEAD, LEDGE, WALKS = 1.15, 1.6, 2.4, 0.2, 25.0, 2.1, 0.03, 2.5
DRAWN = (0, 1, 2, 3, 6, 7, 11)
TALL = {0: 8.0, 7: 2.6}
HEDGE = (5, 6)
BOTH, DREAM, TODAY = 0, 1, 2
SHRUB = np.dtype(
    [("x", "<u2"), ("y", "<u2"), ("high", "u1"), ("wide", "u1"), ("deep", "u1"), ("turn", "u1"), ("kind", "u1")]
)
f4 = lambda s, n: np.frombuffer(base64.b64decode(s or ""), "<f4").reshape(-1, n)


def version(home, name, start):
    return re.search(rf"cache/(s?{start}\d+)", (home / name).read_text())[1]


def read(path):
    d = json.loads(pathlib.Path(path).read_text())
    i, j = d["i"], d["j"]
    n = d["n"]
    o = np.array([i, j]) * CELL
    png = lambda s: cv2.imdecode(np.frombuffer(base64.b64decode(s.split(",")[1]), np.uint8), cv2.IMREAD_COLOR)[
        ..., ::-1
    ]
    mask, drive = png(d["mask"]), png(d["drive"])
    s = np.frombuffer(base64.b64decode(d["shrubs"]), SHRUB) if d.get("shrubs") else np.zeros(0, SHRUB)
    turn = s["turn"] / 256 * 2 * np.pi
    pool = np.zeros((2 * CELL, 2 * CELL), np.uint8)
    if d.get("pond") or d.get("pool"):
        v = (f4(d["pond"], 9) if "pond" in d else f4(d["pool"], 3))[:, :2] - o
        t = f4(d["pondIndex"] if "pond" in d else d["poolIndex"], 3).astype(int)
        for q in v[t]:
            cv2.fillConvexPoly(pool, np.round((q * 2 - 0.5) * 16).astype(np.int32), 1, shift=4)
    if "shore" in d:
        r = f4(d["shore"], 11)
        quay = r[:, :2]
        r = r[r[:, 7] == 0]
        banks = r[:, :5]
    else:
        b = f4(d["banks"], 10)
        e = b[:, 2:4] - b[:, :2]
        banks = np.c_[
            (b[:, :2] + b[:, 2:4]) / 2,
            np.c_[e[:, 1], -e[:, 0]] / np.maximum(np.hypot(*e.T), 1e-6)[:, None],
            (b[:, 4] + b[:, 5]) / 2,
        ]
        quay = banks[:, :2]
    walls = np.c_[f4(d["walls"], 8), f4(d["feet"], 2)]
    own = np.array(d["own"], float)
    down = np.minimum(np.minimum(-3, walls[:, 8] - 2), f4(d["low"], 1)[:, 0] - 0.5 if "low" in d else 0.0)[
        walls[:, 4] == 0
    ]
    walls = walls[walls[:, 4] == 0]
    tip = walls[:, 5].copy()
    roofs = f4(d["roofs"], 9)
    if len(walls) and len(roofs):
        a = walls[:, :2]
        b = walls[:, 2:4]
        l = np.maximum(np.hypot(*(b - a).T), 1e-6)[:, None]
        at, k = shapely.STRtree(shapely.polygons(roofs[:, :6].reshape(-1, 3, 2))).query(
            shapely.points((a + b) / 2 + np.c_[a[:, 1] - b[:, 1], b[:, 0] - a[:, 0]] / l * 1.5), predicate="intersects"
        )
        same = walls[at, 7] == roofs[k, 8]
        np.maximum.at(tip, at[same], roofs[k[same], 6])
    return {
        "at": (i, j),
        "quay": quay,
        "ground": f4(d["ground"], n).copy(),
        "level": f4(d["levels"], n).copy() if d["levels"] else None,
        "way": mask[..., 0].copy(),
        "wet": mask[..., 2].copy(),
        "road": drive[..., 0].copy(),
        "solid": np.unpackbits(np.frombuffer(base64.b64decode(d["solid"]), np.uint8)).reshape(CELL, CELL),
        "tops": np.frombuffer(base64.b64decode(d["tops"]), np.uint8).reshape(CELL, CELL),
        "pool": pool,
        "trees": f4(d["trees"], 6).copy(),
        "things": f4(d["things"], 7).copy(),
        "paths": f4(d["paths"], 10).copy(),
        "banks": banks,
        "walls": np.c_[walls, own[walls[:, 7].astype(int)], tip, down] if len(walls) else np.zeros((0, 13)),
        "shrubs": np.c_[
            s["x"] / 512 + o[0],
            s["y"] / 512 + o[1],
            s["high"] / 28,
            s["wide"] / 24,
            s["deep"] / 24,
            turn,
            s["kind"] & 31,
            s["kind"] >> 5,
        ],
    }


class City:
    def __init__(self, home, only=None):
        self.home = home
        self.version = version(home, "tile.py", "t")
        files = sorted((home / "cache").glob(self.version + "_*.json"))
        files = [
            f for f in files if not only or next((only / "cache").glob("t[0-9]*" + f.name[len(self.version) :]), None)
        ]
        with ProcessPoolExecutor(2) as p:
            self.blocks = list(p.map(read, files, chunksize=16))
        at = np.array([b["at"] for b in self.blocks])
        self.low = at.min(0)
        n = at.max(0) - self.low + 1
        self.origin = self.low * CELL
        w, h = (n * CELL).tolist()
        self.ground = np.full((h // 2 + 1, w // 2 + 1), np.nan, np.float32)
        self.level = self.ground.copy()
        big = lambda s, v=0: np.full((h * s, w * s), v, np.uint8)
        self.way, self.wet, self.road, self.pool, self.solid, self.tops, self.has = (
            big(2),
            big(2),
            big(2),
            big(2),
            big(1),
            big(1),
            big(1),
        )
        for b in self.blocks:
            a, c = (np.array(b["at"]) - self.low) * CELL
            cells = np.s_[c // 2 : c // 2 + 65, a // 2 : a // 2 + 65]
            self.ground[cells] = b["ground"]
            if b["level"] is not None:
                self.level[cells] = np.where(np.isnan(b["level"]), self.level[cells], b["level"])
            for k in ("way", "wet", "road", "pool"):
                getattr(self, k)[c * 2 : c * 2 + 2 * CELL, a * 2 : a * 2 + 2 * CELL] = b[k]
            for k in ("solid", "tops"):
                getattr(self, k)[c : c + CELL, a : a + CELL] = b[k]
            self.has[c : c + CELL, a : a + CELL] = 1
        for k in ("trees", "things", "paths", "banks", "quay", "walls", "shrubs"):
            setattr(self, k, np.concatenate([b[k] for b in self.blocks]))
        self.blocks = [{"at": b["at"], "ground": b["ground"]} for b in self.blocks]
        self.decks = json.loads(
            (home / os.environ.get("BRIDGES", "cache/" + version(home, "bridges.py", "bridges") + ".json")).read_text()
        )["decks"]
        self.shape = [
            shapely.Polygon([p[:2] for p in d["rings"][0]], [[p[:2] for p in r] for r in d["rings"][1:]])
            for d in self.decks
        ]
        self.tree = shapely.STRtree(self.shape)
        [shapely.prepare(q) for q in self.shape]

    def pick(self, image, p, scale):
        q = np.floor((np.asarray(p)[:, :2] - self.origin) * scale).astype(int)
        ok = (q >= 0).all(1) & (q[:, 0] < image.shape[1]) & (q[:, 1] < image.shape[0])
        out = np.zeros(len(q), image.dtype)
        out[ok] = image[q[ok, 1], q[ok, 0]]
        return out

    def land(self, p):
        q = np.clip((np.asarray(p, float)[:, :2] - self.origin) / 2, 0, np.array(self.ground.shape[::-1]) - 1.001)
        a = q.astype(int)
        f = q - a
        g = self.ground
        r, c = a[:, 1], a[:, 0]
        return (g[r, c] * (1 - f[:, 0]) + g[r, c + 1] * f[:, 0]) * (1 - f[:, 1]) + (
            g[r + 1, c] * (1 - f[:, 0]) + g[r + 1, c + 1] * f[:, 0]
        ) * f[:, 1]

    def height(self, p):
        q = np.clip(
            np.round((np.asarray(p, float)[:, :2] - self.origin) / 2).astype(int),
            0,
            np.array(self.ground.shape[::-1]) - 1,
        )
        z = self.level[q[:, 1], q[:, 0]]
        return np.where(np.isnan(z), self.land(p), z)

    def deck(self, p, which=None):
        p = np.asarray(p, float)[:, :2]
        out = np.full(len(p), np.nan)
        for k in range(len(self.decks)) if which is None else which:
            x0, y0, x1, y1 = self.shape[k].bounds
            near = np.flatnonzero((p[:, 0] >= x0) & (p[:, 0] <= x1) & (p[:, 1] >= y0) & (p[:, 1] <= y1))
            near = near[shapely.contains_xy(self.shape[k], p[near, 0], p[near, 1])]
            if not len(near):
                continue
            g = self.decks[k]["grid"]
            z = np.asarray(g["z"], float).reshape(-1, g["n"])
            u, v = np.maximum(0, (p[near, 0] - g["x"] - 0.5) / 2), np.maximum(0, (p[near, 1] - g["y"] - 0.5) / 2)
            a, b = np.minimum(z.shape[1] - 2, u.astype(int)), np.minimum(z.shape[0] - 2, v.astype(int))
            s, t = np.minimum(1, u - a), np.minimum(1, v - b)
            out[near] = np.fmax(
                out[near],
                (z[b, a] * (1 - s) + z[b, a + 1] * s) * (1 - t) + (z[b + 1, a] * (1 - s) + z[b + 1, a + 1] * s) * t,
            )
        return out

    @functools.cached_property
    def lidar(self):
        h, w = self.ground.shape
        G, S = np.full((2, h, w), np.nan, np.float32)
        R = np.zeros((h, w), bool)
        half = CHUNK // 2
        at = {
            (int(i), int(j))
            for i, j in np.floor_divide(np.array([b["at"] for b in self.blocks]), CHUNK // CELL)
            if (HERE / f"cache/h_{i}_{j}.npz").exists()
        }
        for a, b in at:
            g, s = heights(a, b)
            g, s, o = (
                v[PAD : PAD + CHUNK : 2, PAD : PAD + CHUNK : 2]
                for v in (g, s, soil.away(soil.roofs(g, s)) <= soil.WALL)
            )
            c, r = (np.array([a, b]) * CHUNK - self.origin) // 2
            c0, r0 = max(0, -c), max(0, -r)
            c1, r1 = min(half, w - c), min(half, h - r)
            to = np.s_[r + r0 : r + r1, c + c0 : c + c1]
            G[to], S[to], R[to] = g[r0:r1, c0:c1], s[r0:r1, c0:c1], o[r0:r1, c0:c1]
        return G, S, R

    @functools.cached_property
    def roads(self):
        return [
            (l, t)
            for l, t in world()[2]
            if t["highway"] in bridges.KINDS[: bridges.CARS]
            and t.get("tunnel") in (None, "no")
            and shapely.box(*self.origin, *(self.origin + np.array(self.solid.shape[::-1]))).contains(l)
        ]

    @functools.cached_property
    def covered(self):
        m = np.zeros(self.solid.shape, np.uint8)
        for q in self.shape:
            cv2.fillPoly(
                m,
                [
                    np.round((np.array(r.coords) - self.origin - 0.5) * 16).astype(np.int32)
                    for r in (q.exterior, *q.interiors)
                ],
                1,
                shift=4,
            )
        return m

    def nodes(self, m):
        v, u = np.nonzero(m)
        return np.c_[u, v] * 2.0 + self.origin


def rows(p, amount, note=""):
    p = np.asarray(p, float).reshape(-1, p.shape[-1] if len(p) else 2)
    return [
        (float(a), float(x), float(y), n)
        for a, (x, y), n in zip(
            np.broadcast_to(amount, len(p)), p[:, :2], note if isinstance(note, (list, np.ndarray)) else [note] * len(p)
        )
    ]


def relief(z):
    z = np.where(np.isnan(z), np.nanmedian(z), z).astype(np.float32)
    return z - cv2.medianBlur(cv2.medianBlur(cv2.medianBlur(z, 5), 5), 5)


def ground(c):
    out = {}
    G, S, R = c.lidar
    top, true = relief(c.ground), relief(G)
    m = np.ones(c.ground.shape, np.uint8)
    for l, _ in c.roads:
        cv2.polylines(m, [np.round((np.array(l.coords) - c.origin) / 2 * 16).astype(np.int32)], False, 0, 1, shift=4)
    near = (cv2.distanceTransform(m, cv2.DIST_L2, 5) < 7) & np.isnan(c.level) & ~np.isnan(c.ground)
    up = near & (top > 1.2) & (top - true > 0.8)
    down = near & (top < -1.2) & (top - true < -0.8)
    out["ground.spike"] = rows(c.nodes(up), top[up])
    out["ground.pit"] = rows(c.nodes(down), -top[down])
    at = {b["at"]: b["ground"] for b in c.blocks}
    seam = []
    for (i, j), g in at.items():
        for o, mine, edge in (((i + 1, j), g[:, -1], 0), ((i, j + 1), g[-1], 1)):
            if o in at:
                miss = abs(mine - (at[o][:, 0] if edge == 0 else at[o][0]))
                k = np.flatnonzero(miss > 0.03)
                seam += rows(
                    np.c_[np.full(len(k), (i + 1) * CELL), j * CELL + k * 2]
                    if edge == 0
                    else np.c_[i * CELL + k * 2, np.full(len(k), (j + 1) * CELL)],
                    miss[k],
                )
    q = np.array([s[1:3] for s in seam]).reshape(-1, 2)
    keep = (
        np.isnan(c.level[tuple(((q - c.origin) / 2).astype(int).T[::-1])])
        & (np.max([c.pick(c.solid, q + s, 1) for s in ((0, 0), (-1, 0), (0, -1), (-1, -1))], 0) == 0)
        if len(q)
        else []
    )
    out["ground.seam"] = [s for s, k in zip(seam, keep) if k]
    big = lambda a: cv2.resize(a, None, fx=2, fy=2, interpolation=cv2.INTER_NEAREST) > 0
    hole = (c.wet > 131) & ~(cv2.dilate(c.pool, np.ones((5, 5))) > 0) & ~big(c.solid) & ~big(c.covered) & big(c.has)
    n, mark, info, mid = cv2.connectedComponentsWithStats(hole.astype(np.uint8))
    out["ground.hole"] = [(float(info[k, 4]), *(mid[k] / 2 + c.origin).tolist(), "") for k in range(1, n)]
    b = c.banks
    land = b[:, :2] + b[:, 2:4] * 1.6
    miss = c.land(land) - b[:, 4]
    bad = (
        (abs(miss) > 0.35)
        & (c.pick(c.covered, land, 1) == 0)
        & (c.pick(c.solid, land, 1) == 0)
        & (c.pick(c.has, land, 1) > 0)
    )
    out["ground.bank"] = rows(b[bad, :2], abs(miss[bad]), ["land above" if v > 0 else "gap" for v in miss[bad]])
    c.counts["ground.bank"] = len(b)
    v, u = np.nonzero(c.covered)
    p = np.c_[u, v] + c.origin + 0.5
    z, d = c.land(p), c.deck(p)
    bad = z > d + 0.02
    out["ground.bridge"] = rows(p[bad], (z - d)[bad])
    gy, gx = np.gradient(c.ground, 2.0)
    tilt = np.hypot(gx, gy)
    wall = cv2.resize(
        cv2.distanceTransform(1 - c.solid, cv2.DIST_L2, 5)[::2, ::2],
        c.ground.shape[::-1],
        interpolation=cv2.INTER_NEAREST,
    )
    land = np.isnan(c.level) & ~np.isnan(c.ground)
    known = (wall > 4) | ~land
    smooth = soil.fill(np.nan_to_num(c.ground, nan=60.0), known)
    side = distance_transform_edt(~known, return_distances=False, return_indices=True)
    miss = c.ground - smooth
    own = c.ground - c.ground[side[0], side[1]]
    miss = np.where(np.sign(miss) == np.sign(own), np.sign(miss) * np.minimum(abs(miss), abs(own)), 0.0)
    shown = ~R & (abs(c.ground - G) < 0.3)
    inner = cv2.distanceTransform(np.pad((~np.isnan(c.ground)).astype(np.uint8), 1), cv2.DIST_L2, 5)[1:-1, 1:-1] > 5
    bad = (
        land
        & inner
        & (wall > 0)
        & (wall <= 3)
        & (abs(miss) > 0.4)
        & ~shown
        & (cv2.resize(c.covered, c.ground.shape[::-1], interpolation=cv2.INTER_NEAREST) == 0)
    )
    out["ground.wall"] = rows(c.nodes(bad), abs(miss[bad]), ["hump" if v > 0 else "pit" for v in miss[bad]])
    beside = (
        cv2.dilate(
            cv2.resize(c.covered, (c.ground.shape[1], c.ground.shape[0]), interpolation=cv2.INTER_NEAREST),
            np.ones((7, 7)),
        )
        > 0
    )
    bad = (tilt > 1.73) & beside & np.isnan(c.level)
    out["ground.slab"] = rows(np.repeat(c.nodes(bad), 4, 0), np.repeat(tilt[bad], 4))
    return out


def pond(c):
    out = {}
    G, _, _ = c.lidar
    known = ~np.isnan(c.level)
    dry = cv2.resize(c.covered, c.ground.shape[::-1], interpolation=cv2.INTER_NEAREST) == 0
    off = cv2.medianBlur(np.where(known & ~np.isnan(G), G - c.level, 0).astype(np.float32), 5)
    inner = cv2.distanceTransform(known.astype(np.uint8), cv2.DIST_L2, 5) > 2
    bad = known & dry & inner & (abs(off) > 1.5)
    p = c.nodes(bad)
    w = water.water()
    canal = shapely.union_all([q for q in w.Q if q.intersection(w.canal).area > q.area / 2])
    drained = shapely.contains_xy(canal.buffer(1), *p.T) & (off[bad] < 0)
    out["water.level"] = rows(
        p[~drained],
        abs(off[bad][~drained]),
        ["water too low" if v > 0 else "water too high" for v in off[bad][~drained]],
    )
    cut = (c.wet > 130).astype(np.uint8)
    edge = (cv2.dilate(cut, np.ones((3, 3), np.uint8)) > 0) & (cut == 0)
    v, u = np.nonzero(edge)
    p = np.c_[u, v] / 2 + c.origin + 0.25
    p = p[(c.pick(c.covered, p, 1) == 0) & (c.pick(c.solid, p, 1) == 0) & (c.pick(c.has, p, 1) > 0)]
    if len(c.quay) and len(p):
        p = p[cKDTree(c.quay).query(p, distance_upper_bound=4.0)[0] > 4]
    far, at = distance_transform_edt(~known, return_indices=True)
    q = tuple(np.clip(np.round((p - c.origin) / 2).astype(int), 0, np.array(known.shape[::-1]) - 1).T[::-1])
    rise = c.land(p) - c.level[at[0][q], at[1][q]]
    bad = (far[q] < 4) & (rise > 0.05)
    out["water.gap"] = rows(p[bad], rise[bad])
    c.counts["water.gap"] = len(p)
    return out


def passes(c):
    import through

    W, hits, why, _ = through.crossed()
    c.counts["through.wall"] = len(hits)
    return {"through.wall": through.struck(lambda p: np.where(c.pick(c.has, p, 1) > 0, c.land(p), np.nan))}


def stand(c):
    out = {}
    marks = {int(o) for m in json.loads((HERE / "page/models/index.json").read_text()) for o in m["own"]}
    w = c.walls
    l = np.hypot(w[:, 2] - w[:, 0], w[:, 3] - w[:, 1])
    mid = (w[:, :2] + w[:, 2:4]) / 2
    front = mid + np.c_[w[:, 3] - w[:, 1], w[:, 0] - w[:, 2]] / np.maximum(l, 1e-6)[:, None] * 1.6
    g = c.land(front)
    mine = (
        ~np.isin(w[:, 10].astype(np.int64), list(marks))
        & (l > 2)
        & (c.pick(c.solid, front, 1) == 0)
        & (c.pick(c.has, front, 1) > 0)
    )
    t = np.linspace(0, 1, 9)[:, None]
    line = (w[:, None, :2] * (1 - t) + w[:, None, 2:4] * t).reshape(-1, 2)
    under = w[:, 6] + w[:, 12] - c.land(line).reshape(-1, 9).min(1)
    bad = (l > 1) & (under > 0.02) & (c.pick(c.has, mid, 1) > 0) & ~np.isin(w[:, 10].astype(np.int64), list(marks))
    out["stand.open"] = rows(mid[bad], under[bad], [f"house {int(o)}" for o in w[bad, 10]])
    bad = mine & (g > w[:, 6] + w[:, 11] - 1.5)
    out["stand.buried"] = rows(mid[bad], (g - w[:, 6] - w[:, 11] + 1.5)[bad], [f"house {int(o)}" for o in w[bad, 10]])
    part = np.linspace(0, 1, 9)
    at = (w[:, None, :2] * (1 - part)[:, None] + w[:, None, 2:4] * part[:, None]) + (
        np.c_[w[:, 3] - w[:, 1], w[:, 0] - w[:, 2]] / np.maximum(l, 1e-6)[:, None]
    )[:, None] * 0.6
    far = at.reshape(-1, 2)
    z = c.land(far).reshape(-1, 9)
    past = far + (front - mid).repeat(9, 0) / 1.6
    z[((c.pick(c.solid, past, 1) > 0) | (c.pick(c.has, far, 1) == 0)).reshape(-1, 9)] = np.nan
    door = w[:, 6] + w[:, 8] + 0.05
    seen = mine & (l > 1.7) & (w[:, 5] - w[:, 8] > 2.4) & ~np.isnan(z).all(1)
    high = np.where(np.isnan(z), -1e9, z).max(1) - door
    low = door - np.where(np.isnan(z), 1e9, z).min(1)
    miss = high + 0.05
    bad = mine & ~np.isnan(z).all(1) & (abs(miss) > 0.3)
    out["stand.building"] = rows(mid[bad], abs(miss[bad]), ["sinks" if v > 0 else "floats" for v in miss[bad]])
    bad = seen & (high > 0.15)
    out["front.sunk"] = rows(mid[bad], high[bad])
    bad = seen & (low > 0.3) & (w[:, 9] >= 0)
    out["front.high"] = rows(mid[bad], low[bad])
    c.counts["front.sunk"] = c.counts["front.high"] = int(seen.sum())
    t = c.trees
    miss = t[:, 2] - c.land(t)
    bad = abs(miss) > 0.3
    out["stand.tree"] = rows(t[bad], abs(miss[bad]), ["floats" if v > 0 else "sinks" for v in miss[bad]])
    s = c.shrubs
    arm = (
        np.c_[np.cos(s[:, 5]), np.sin(s[:, 5])]
        * (s[:, 3] / 2)[:, None]
        * np.where(np.isin(s[:, 6], HEDGE), 1.0, 0.6)[:, None]
    )
    mid = c.land(s)
    ends = np.stack([c.land(s[:, :2] + arm * k) for k in (-1, 1)])
    miss = mid - ends.min(0)
    bad = miss > 0.3
    out["stand.shrub"] = rows(s[bad], miss[bad], ["hedge" if k in HEDGE else "shrub" for k in s[bad, 6]])
    q = c.things[np.isin(c.things[:, 3], DRAWN)]
    g, d = c.height(q), c.deck(q)
    miss = q[:, 2] - g
    other = q[:, 2] - d
    miss = np.where(~np.isnan(other) & (abs(other) < abs(miss)), other, miss)
    bad = abs(miss) > 0.3
    out["stand.thing"] = rows(
        q[bad],
        abs(miss[bad]),
        [f"kind {int(k)} {'floats' if v > 0 else 'sinks'}" for k, v in zip(q[bad, 3], miss[bad])],
    )
    return out


def place(c):
    t, s = c.trees, c.shrubs
    every = np.r_[
        np.c_[t[:, :2], np.where(t[:, 5] > 0.5, DREAM, BOTH), np.zeros(len(t))],
        np.c_[s[:, :2], s[:, 7], np.ones(len(s))],
    ]
    name = np.where(every[:, 3] > 0, "shrub", "tree")
    free = c.pick(c.covered, every, 1) == 0
    when = every[:, 2]
    road = (c.pick(c.road, every, 2) - 128.0) / 32
    way = c.pick(c.way, every, 2) / 16.0 - 8
    amount = np.where(when == DREAM, way, road)
    bad = free & (amount > 0.3)
    out = {"place.road": rows(every[bad], amount[bad], name[bad])}
    p = c.paths[np.isnan(c.paths[:, 8])]
    T = shapely.STRtree(shapely.linestrings(p[:, :4].reshape(-1, 2, 2)))
    at = shapely.points(every[:, :2])
    i, k = T.query(at, predicate="dwithin", distance=1.4)
    over = np.zeros(len(every))
    if len(i):
        np.maximum.at(over, i, p[k, 4] / 2 - shapely.distance(at[i], T.geometries[k]))
    bad = free & (over > 0)
    out["place.path"] = rows(every[bad], over[bad], name[bad])
    bad = c.pick(c.solid, every, 1) > 0
    climb = np.r_[np.zeros(len(t), bool), s[:, 6] == 11]
    deep = c.pick(np.minimum(cv2.distanceTransform(c.solid, cv2.DIST_L2, 3) * 10, 250).astype(np.uint8), every, 1) / 10
    bad &= (deep > 1.0) & ~climb
    out["place.building"] = rows(every[bad], deep[bad], name[bad])
    wet = c.pick(c.wet, every, 2) / 16.0 - 8
    reed = np.r_[np.zeros(len(t), bool), s[:, 6] == 8]
    bad = free & (wet > 0.5) & ~reed
    out["place.water"] = rows(every[bad], wet[bad], name[bad])
    return out


def beside(p, off):
    e = np.gradient(p, axis=0)
    e /= np.hypot(*e.T)[:, None] + 1e-9
    return p + np.c_[e[:, 1], -e[:, 0]] * off


def along(line, step):
    d = np.arange(0, line.length + step / 2, step)
    return shapely.get_coordinates(shapely.line_interpolate_point(line, np.minimum(d, line.length)))


def runs(ways, ends, flags, near, reach=REACH):
    meet = collections.defaultdict(list)
    way = lambda a, b: (np.asarray(b, float) - a) / (np.hypot(*(np.asarray(b, float) - a)) + 1e-9)
    for k, (a, b) in enumerate(ends):
        meet[a].append((k, True))
        meet[b].append((k, False))

    def grow(k, forth):
        c = np.array(ways[k].coords)
        c = c if forth else c[::-1]
        pts = [c]
        up = [np.full(len(c), flags[k])]
        at = ends[k][1 if forth else 0]
        long = 0
        seen = {k}
        while long < reach:
            head = way(pts[-1][-2], pts[-1][-1])
            best = None
            for o, start in meet[at]:
                if o in seen:
                    continue
                q = np.array(ways[o].coords)
                q = q if start else q[::-1]
                s = float(head @ way(q[0], q[1]))
                if s > -0.3 and (best is None or s > best[0]):
                    best = (s, o, start, q)
            if not best:
                break
            _, o, start, q = best
            seen.add(o)
            pts.append(q[1:] if len(q) > 2 else q)
            up.append(np.full(len(pts[-1]), flags[o]))
            long += ways[o].length
            at = ends[o][1 if start else 0]
        return np.concatenate(pts), np.concatenate(up)

    for k in near:
        b, ub = grow(k, False)
        f, uf = grow(k, True)
        n = len(ways[k].coords)
        yield k, np.concatenate([b[n:][::-1], f]), np.concatenate([ub[n:][::-1], uf])


def crossing(c, line, up, off, which, rule, step=0.1):
    keep = np.r_[True, np.hypot(*np.diff(line, axis=0).T) > 0.02]
    line, up = line[keep], up[keep]
    if len(line) < 2:
        return None
    whole = shapely.LineString(line)
    touch = whole.intersection(shapely.union_all([c.shape[k] for k in which]).buffer(3))
    if touch.is_empty:
        return None
    far = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
    at = [whole.project(shapely.Point(q)) for q in shapely.get_coordinates(touch)]
    d = np.arange(max(0, min(at) - REACH), min(far[-1], max(at) + REACH), step)
    if len(d) < 20:
        return None
    p = np.c_[np.interp(d, far, line[:, 0]), np.interp(d, far, line[:, 1])]
    smooth = gaussian_filter1d(p, 6, axis=0, mode="nearest")
    p = beside(smooth, off)
    g, k = c.height(p), c.deck(p)
    if rule == "walk":

        def walk(order):
            z = np.empty(len(p))
            now = None
            for i in order:
                now = z[i] = (
                    k[i] if not np.isnan(k[i]) and (now is None or np.isnan(g[i]) or now > k[i] - FALL) else g[i]
                )
            return z

        both = [walk(range(len(p))), walk(range(len(p) - 1, -1, -1))]
    else:
        flag = up[np.minimum(np.searchsorted(far, d), len(up) - 1)] > 0
        both = [np.where(~np.isnan(k) & (flag | (k - g < HEAD)), k, g)]
    worst = None
    for z in both:
        gap = 2
        jump = abs(z[gap:] - z[:-gap])
        hit = (c.pick(c.solid, p, 1) == 0) & (np.hypot(*(p - smooth).T) < abs(off) + 0.1)
        jump = np.where(hit[gap:] & hit[:-gap], jump, 0)
        i = int(np.nanargmax(jump)) if np.isfinite(jump).any() else 0
        if worst is None or jump[i] > worst[0]:
            worst = (float(jump[i]), *p[i + 1])
    return worst


def cross(c):
    import drives
    import walks

    out = {}
    raw = json.loads(walks.walks()[0])
    W = [shapely.LineString(np.array(w[4:]).reshape(-1, 2)) for w in raw]
    net = json.loads(drives.drives())["ways"]
    D = [shapely.LineString(np.array(w[9:]).reshape(-1, 2)) for w in net]
    wide = {0: 0.55, 1: 2.0, 2: 0.55, 3: 3.2}
    for name, lines, ends, flags, pick, offs, rule in (
        (
            "cross.walk",
            W,
            [w[1:3] for w in raw],
            [0] * len(raw),
            [k for k, w in enumerate(raw) if w[0] != 2],
            lambda k: [wide[raw[k][0]] * q for q in ((-1, 0.15, 1) if raw[k][0] != 3 else (0.15, 1))],
            "walk",
        ),
        (
            "cross.car",
            D,
            [w[:2] for w in net],
            [w[7] for w in net],
            [k for k, w in enumerate(net) if w[6] >= 0],
            lambda k: sorted(
                {(q + 0.5) * net[k][4] - (net[k][2] * net[k][4] / 2 if not net[k][3] else 0) for q in range(net[k][2])}
                | {-(q + 0.5) * net[k][4] for q in range(net[k][3])}
            ),
            "car",
        ),
        (
            "cross.bike",
            D,
            [w[:2] for w in net],
            [w[7] for w in net],
            [k for k, w in enumerate(net) if w[8] > 0],
            lambda k: [0.7, -0.7] if net[k][6] < 0 else [net[k][2] * net[k][4] / (1 if net[k][3] else 2) - 0.6],
            "car",
        ),
    ):
        chosen = set(pick)
        T = shapely.STRtree(lines)
        i, _ = T.query(c.shape, predicate="intersects")[::-1]
        near = [k for k in sorted(set(i.tolist())) if k in chosen]
        bad = []
        n = 0
        for k, line, up in runs(lines, ends, flags, near):
            which = c.tree.query(shapely.LineString(line).buffer(5), predicate="intersects")
            n += 1
            worst = max((w for w in (crossing(c, line, up, o, which, rule) for o in offs(k)) if w), default=None)
            if worst and worst[0] > STEP:
                bad.append((*worst, "falls" if worst[0] > 1 else "steps"))
        out[name] = bad
        c.counts[name] = n
    return out


def painted(d, p):
    v = np.reshape(d["v"], (-1, 4))
    t = np.reshape(d["t"], (-1, 3))
    out = np.full(len(p), np.nan)
    T = shapely.STRtree(shapely.polygons(v[t][:, :, :2]))
    for i, k in zip(*T.query(shapely.points(p), predicate="intersects")):
        a, b, e = v[t[k]]
        m = np.array([a[:2] - e[:2], b[:2] - e[:2]]).T
        u = np.linalg.solve(m, p[i] - e[:2]) if abs(np.linalg.det(m)) > 1e-9 else (1 / 3, 1 / 3)
        out[i] = a[3] * u[0] + b[3] * u[1] + e[3] * (1 - u[0] - u[1])
    return out


def bands(decks):
    out = []
    n = 0
    for d in decks:
        q = shapely.Polygon([p[:2] for p in d["rings"][0]], [[p[:2] for p in r] for r in d["rings"][1:]])
        for x, y, ex, ey, half, kind in d.get("ends", []):
            if kind not in bridges.KINDS[: bridges.CARS]:
                continue
            s = np.arange(0.3, 3.4, 0.3)
            p = np.c_[x - ex * s, y - ey * s]
            ray = [
                shapely.LineString([p[-1], p[-1] + np.array([-ey, ex]) * w * 40]).intersection(q.boundary)
                for w in (1, -1)
            ]
            side = min((r.distance(shapely.Point(p[-1])) for r in ray if not r.is_empty), default=99.0)
            if side < WALKS + 0.5:
                continue
            n += 1
            rim = painted(d, p)
            wide = float((rim < WALKS).sum() * 0.3)
            if wide > 0:
                out.append((round(wide, 1), x, y, f"{d['name'] or '-'} {kind}"))
    return out, n


def ledges(decks, ground, made=bridges.aprons):
    out = []
    n = 0
    for d in decks:
        if not d.get("ends"):
            continue
        edge = np.array(bridges.aprons(d, ground, 0.3, 0.0, 99.0)).reshape(-1, 14)
        has = {tuple(r[:2]) for r in made(d, ground)} if made else set()
        n += len(d["ends"])
        bad = [
            (float(r[2] - r[6]), float(r[0]), float(r[1]), d["name"] or "-")
            for r in edge
            if r[2] - r[6] > LEDGE and tuple(r[:2]) not in has
        ]
        for x, y, ex, ey, half, _ in d["ends"]:
            near = [
                b
                for b in bad
                if abs((b[1] - x) * ex + (b[2] - y) * ey) < 6 and abs((b[2] - y) * ex - (b[1] - x) * ey) < half
            ]
            out += [max(near)] if near else []
    return out, n


def spans(c):
    out = {"bridge.end": [], "bridge.wall": [], "bridge.span": [], "bridge.pierced": []}
    L, Lt = world()[2:4]
    key = lambda p: (round(p[0], 1), round(p[1], 1))
    over = [
        k
        for k, (l, t) in enumerate(L)
        if t.get("bridge") not in (None, "no")
        and t["highway"] in bridges.KINDS
        and len(c.tree.query(l, predicate="intersects"))
    ]
    meet = collections.defaultdict(list)
    for k, (l, t) in enumerate(L):
        if t["highway"] in bridges.KINDS and t.get("tunnel") in (None, "no"):
            [meet[key(l.coords[e])].append((k, e)) for e in (0, -1)]
    bridge = set(over)
    n = 0
    for k in over:
        l, t = L[k]
        for e in (0, -1):
            nexts = [(o, f) for o, f in meet[key(l.coords[e])] if o != k]
            if not nexts or any(o in bridge for o, _ in nexts):
                continue
            inner = np.array(l.coords)
            inner = inner if e == -1 else inner[::-1]
            head = inner[-1] - inner[-2]
            best = max(
                nexts,
                key=lambda v: (lambda q: float(head @ (q[1] - q[0])) / (np.hypot(*(q[1] - q[0])) + 1e-9))(
                    np.array(L[v[0]][0].coords)[:: 1 if v[1] == 0 else -1]
                ),
            )
            q = np.array(L[best[0]][0].coords)[:: 1 if best[1] == 0 else -1]
            a, b = shapely.LineString(inner), shapely.LineString(q)
            line = np.r_[along(a, 0.25)[-48:], along(b, 0.25)[1:100]]
            if len(line) < 8:
                continue
            n += 1
            half = min(bridges.wide(t)[0], bridges.wide(L[best[0]][1])[0]) / 2 - 0.8
            worst = (0,)
            line = gaussian_filter1d(line, 3, axis=0, mode="nearest")
            for off in (-half, 0, half):
                p = beside(line, off)
                d = c.deck(p)
                z = np.where(np.isnan(d), c.height(p), np.fmax(d, np.where(c.height(p) < d + 1, c.height(p), d)))
                jump = abs(z[2:] - z[:-2])
                i = int(np.nanargmax(np.nan_to_num(jump)))
                worst = max(worst, (float(jump[i]), *p[i + 1]))
            if worst[0] > STEP:
                out["bridge.end"].append((*worst, t.get("name", "-")))
            mid = shapely.LineString(line)
            for i in c.tree.query(mid, predicate="intersects"):
                for r in c.decks[i]["rings"]:
                    r = np.array(r)
                    low = r[:, 3] if r.shape[1] > 3 else bridges.sample(r[:, :2])[0]
                    high = np.maximum(r[1:, 2] - low[1:], r[:-1, 2] - low[:-1])
                    s = shapely.linestrings(np.stack([r[:-1, :2], r[1:, :2]], 1))
                    bad = np.flatnonzero((high > PARAPET) & shapely.intersects(s, mid))
                    if len(bad):
                        b = bad[np.argmax(high[bad])]
                        m = r[b : b + 2, :2].mean(0)
                        o = c.deck(
                            [
                                m + (m - c.shape[i].centroid.coords[0]) * 0 + v
                                for v in ((0.8, 0), (-0.8, 0), (0, 0.8), (0, -0.8))
                            ],
                            [v for v in range(len(c.decks)) if v != i],
                        )
                        out["bridge.wall"] += (
                            [] if not np.isnan(o).all() else [(float(high[b]), *m, t.get("name", "-"))]
                        )
    c.counts["bridge.end"] = n
    out["bridge.band"], c.counts["bridge.band"] = bands(c.decks)
    out["bridge.ledge"], c.counts["bridge.ledge"] = ledges(c.decks, c.land)
    for k, (d, q) in enumerate(zip(c.decks, c.shape)):
        x0, y0, x1, y1 = q.bounds
        g = np.stack(np.meshgrid(np.arange(x0 + 1, x1, 3.0), np.arange(y0 + 1, y1, 3.0)), -1).reshape(-1, 2)
        g = g[shapely.contains_xy(q, g[:, 0], g[:, 1])]
        if len(g) < 4:
            continue
        clear = c.deck(g, [k]) - c.height(g)
        piers = (
            [p[:2] for p in d["piers"]]
            if "piers" in d
            else [p for r in d["roads"] if r["lanes"] for p in np.array(r["line"])[9:-1:9, :2].tolist()]
        )
        bank = g[clear < 2.5]
        hold = np.array([*bank.tolist(), *piers]).reshape(-1, 2)
        far = (
            np.full(len(g), 999.0) if not len(hold) else shapely.distance(shapely.points(g), shapely.multipoints(hold))
        )
        r = np.array(d["rings"][0])
        rim = r[:, :2]
        edge = c.height(
            rim
            + (rim - np.array(q.centroid.coords[0]))
            / np.maximum(np.hypot(*(rim - np.array(q.centroid.coords[0])).T), 1e-6)[:, None]
            * 1.5
        )
        held = rim[r[:, 2] - edge < 2.5]
        if len(held):
            far = np.minimum(far, shapely.distance(shapely.points(g), shapely.multipoints(held)))
        bad = (clear > 4) & (far > (95 if d["truss"] else 30))
        m = int(np.argmax(np.where(bad, far, 0)))
        if bad.any():
            out["bridge.span"].append((float(min(far[m], 999)), *g[m], f"{d['name'] or '-'} {int(bad.sum() * 9)} m2"))
    p = (
        np.r_[
            np.c_[c.trees[:, :4], np.zeros(len(c.trees))],
            np.c_[
                c.things[:, :3],
                [TALL.get(int(k), 1.2) for k in c.things[:, 3]],
                np.where(np.isin(c.things[:, 3], DRAWN), 1, 2),
            ],
        ]
        if len(c.things)
        else np.c_[c.trees[:, :4], np.zeros(len(c.trees))]
    )
    p = p[p[:, 4] < 2]
    z = c.deck(p)
    bad = (p[:, 2] < z - 1.0) & (p[:, 2] + p[:, 3] > z - THICK)
    out["bridge.pierced"] = rows(p[bad], (p[:, 2] + p[:, 3] - z + THICK)[bad], np.where(p[bad, 4] > 0, "thing", "tree"))
    v, u = np.nonzero(cv2.erode(c.covered, np.ones((5, 5))) & c.solid)
    q = np.c_[u, v] + c.origin + 0.5
    if len(q):
        g, z = c.land(q), c.deck(q)
        bad = (g < z - 2) & (g + c.pick(c.tops, q, 1) > z + 0.5)
        out["bridge.pierced"] += [
            (float(len(s)), *s.mean(0), "m2 of building") for s in clusters(q[bad]) if len(s) > 20
        ]
    return out


def clusters(p):
    if not len(p):
        return []
    from scipy.sparse.csgraph import connected_components
    from scipy.spatial import cKDTree

    n, k = connected_components(cKDTree(p).sparse_distance_matrix(cKDTree(p), 1.6), directed=False)
    return [p[k == i] for i in range(n)]


def streets(c):
    step, bump = [], []
    for l, t in c.roads:
        up = t.get("bridge") not in (None, "no")
        p = along(l, 1.0)
        if len(p) < 3:
            continue
        near = c.tree.query(l, predicate="intersects")
        g = c.height(p)
        d = c.deck(p, near)
        rides = np.full(len(p), up)
        part = [] if up else bridges.ridden(l, [c.decks[k] for k in near], 0.7, 4.0)
        rides |= shapely.distance(shapely.points(p), shapely.union_all(part)) < 0.6 if part else False
        z = np.where(np.isnan(d) | ~rides & (abs(d - g) > 1.5), g, d)
        hop = abs(np.diff(z))
        bad = np.flatnonzero(hop > 0.15)
        step += rows(p[bad], hop[bad], t.get("name", "-"))
        if not up and l.length > 12:
            r = abs(z - gaussian_filter1d(z, 8, mode="nearest"))
            k = int(np.nanargmax(np.nan_to_num(r)))
            bump += [(float(r[k]), *p[k], t.get("name", "-"))] if r[k] > 0.3 else []
    return {"road.step": step, "road.bump": bump}


def worst(found, many=10, apart=20.0):
    out = []
    for r in sorted(found, key=lambda r: -r[0]):
        if all(np.hypot(r[1] - o[1], r[2] - o[2]) > apart for o in out):
            out.append(r)
        if len(out) == many:
            break
    return out


def lend(city, room):
    out = {}
    for k, v in vars(city).items():
        if isinstance(v, np.ndarray) and v.nbytes > 1e6 and v.dtype != object:
            np.save(f"{room}/{k}.npy", v)
            v = pathlib.Path(room) / (k + ".npy")
        out[k] = v
    return out


def take(parts):
    global CITY
    CITY = City.__new__(City)
    vars(CITY).update(
        {
            k: np.load(v, mmap_mode="r") if isinstance(v, pathlib.Path) and v.suffix == ".npy" else v
            for k, v in parts.items()
        }
    )


def part(name):
    t = time.time()
    CITY.counts = {}
    out = globals()[name](CITY)
    return name, round(time.time() - t, 1), out, CITY.counts


def look(home=HERE, hands=2, only=None):
    city = City(home, only)
    city.counts = {}
    _ = city.covered
    found = {}
    with (
        tempfile.TemporaryDirectory(dir=HERE / "cache", prefix="tmp_check_") as room,
        ProcessPoolExecutor(hands, initializer=take, initargs=(lend(city, room),)) as p,
    ):
        for name, took, out, counts in p.map(
            part, ("cross", "ground", "spans", "streets", "stand", "place", "pond", "passes")
        ):
            found.update(out)
            city.counts.update(counts)
            print(name, took, "s", file=sys.stderr)
    return city, found


if __name__ == "__main__":
    t = time.time()
    given = lambda k: pathlib.Path(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else None
    home = given("--city") or HERE
    c, found = look(home, only=given("--only"))
    limits = json.loads((HERE / "check.json").read_text())
    fail = 0
    print(f"{len(c.blocks)} blocks ({c.version}), {len(c.decks)} bridges, {time.time() - t:.0f} s")
    for k, rule in limits.items():
        n = len(found[k]) if k != "ground.hole" else int(sum(r[0] for r in found[k]))
        bad = n > rule["limit"]
        fail += bad
        print(
            f"{'over ' if bad else 'fine '} {k:15} {n:6}  limit {rule['limit']:5}  {rule['says']}"
            + (f" (of {c.counts[k]})" if k in c.counts else "")
        )
    for k in limits:
        if found[k]:
            print(f"\n{k}")
            [print(f"  {r[0]:7.2f}  at {r[1]:.0f}, {r[2]:.0f}  {r[3]}") for r in worst(found[k])]
    if "--json" in sys.argv:
        pathlib.Path(sys.argv[sys.argv.index("--json") + 1]).write_text(json.dumps(found))
    sys.exit(1 if fail else 0)
