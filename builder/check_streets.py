import base64
import json
import math
import pickle
import sys

import cv2
import numpy as np
import shapely
from scipy.ndimage import map_coordinates

from home import HERE
from land import CELL, local, world

R = 8
LIMIT = {
    "guessed kerb bend p95, degrees in 2 m": 3.0,
    "kerb miss p95, m": 0.35,
    "height bump p95, cm in 4 m": 4.0,
    "road in houses, m2": 1.0,
    "trees on road": 0,
    "things on road": 0,
    "narrow sidewalk at shops, %": 8.0,
    "car path off road, %": 1.5,
    "lanes under 2.4 m, % of length": 1.0,
}
f4 = lambda s: np.frombuffer(base64.b64decode(s), "<f4")


class City:
    def __init__(self, prefix, scale):
        n = 2 * R * 256
        self.x0 = self.y0 = -R * CELL
        self.drive = np.zeros((n, n), np.float32)
        self.solid = np.zeros((n // 2, n // 2), bool)
        self.trees = []
        self.things = []
        self.paths = []
        self.ground = np.zeros((R * 2 * 64 + 1, R * 2 * 64 + 1), np.float32)
        self.size = []
        self.ms = []
        for i in range(-R, R):
            for j in range(-R, R):
                f = HERE / f"cache/{prefix}_{i}_{j}.json"
                if not f.exists():
                    sys.exit(f"{f.name} is missing: build the inner blocks first")
                b = f.read_bytes()
                d = json.loads(b)
                self.size.append(len(b))
                self.ms.append(d["ms"])
                im = cv2.imdecode(np.frombuffer(base64.b64decode(d["drive"].split(",")[1]), np.uint8), 1)
                u, v = (i + R) * 256, (j + R) * 256
                self.drive[v : v + 256, u : u + 256] = (im[..., 2].astype(np.float32) - 128) / scale
                self.solid[v // 2 : v // 2 + 128, u // 2 : u // 2 + 128] = (
                    np.unpackbits(np.frombuffer(base64.b64decode(d["solid"]), np.uint8)).reshape(128, 128) > 0
                )
                self.trees.append(f4(d["trees"]).reshape(-1, 6))
                self.things.append(f4(d["things"]).reshape(-1, 7))
                self.paths.append(f4(d["paths"]).reshape(-1, 10))
                g = f4(d["ground"]).reshape(65, 65)
                self.ground[v // 4 : v // 4 + 65, u // 4 : u // 4 + 65] = g
        self.trees, self.things, self.paths = map(np.concatenate, (self.trees, self.things, self.paths))

    def road(self, p):
        p = np.asarray(p, float).reshape(-1, 2)
        return map_coordinates(
            self.drive, [(p[:, 1] - self.y0) * 2 - 0.5, (p[:, 0] - self.x0) * 2 - 0.5], order=1, mode="nearest"
        )

    def height(self, p):
        p = np.asarray(p, float).reshape(-1, 2)
        return map_coordinates(self.ground, [(p[:, 1] - self.y0) / 2, (p[:, 0] - self.x0) / 2], order=1, mode="nearest")


def frames():
    out = []
    for p in pickle.loads((HERE / "cache/st1_net.pkl").read_bytes())["spines"]:
        out.append(p)
    return out


def stations(P, E):
    at, nr, k, tag = [], [], [], []
    for p in P:
        e = E[p["run"][0][0]]
        if e["class"] == "service" or len(p["at"]) < 6:
            continue
        d = p["at"]
        turn = np.abs(
            np.r_[
                0,
                np.diff(np.unwrap(np.arctan2(np.gradient(d[:, 1]), np.gradient(d[:, 0])))),
            ]
        )
        calm = np.convolve(turn, np.ones(5), "same") < math.radians(3)
        ok = calm & ~p["mouth"] & (p["place"] == 0) & (np.abs(d) < R * CELL - 30).all(1)
        at.append(d[ok])
        nr.append(p["normal"][ok])
        k.append(np.c_[p["kerb"][0], p["kerb"][1], p["free"][0], p["free"][1]][ok])
        tag += [(p["run"][0][0], int(q)) for q in np.flatnonzero(ok)]
    return np.concatenate(at), np.concatenate(nr), np.concatenate(k), np.array(tag)


def kerb(C, at, nr):
    o = np.arange(0, 14.01, 0.05)
    out = []
    for sd in (1, -1):
        d = C.road((at[:, None] + nr[:, None] * sd * o[None, :, None]).reshape(-1, 2)).reshape(len(at), -1)
        off = (d <= 0) & (o > 1.0)
        k = np.where(off.any(1), off.argmax(1), -1)
        out.append(np.where(k > 0, o[k], np.nan))
    return out


def worst(v, at, n=5):
    k = np.argsort(-np.nan_to_num(v, nan=-1))[:n]
    return [(round(float(at[q, 0])), round(float(at[q, 1])), round(float(v[q]), 2)) for q in k]


def shops():

    out = []
    for f in json.loads((HERE / "cache/ov_place.geojson").read_text())["features"]:
        q = f["properties"]
        c = q.get("basic_category") or ""
        if (q.get("confidence") or 0) > 0.6 and any(
            w in c for w in ("restaurant", "eatery", "cafe", "coffee", "bar", "store", "shop", "bakery", "pub")
        ):
            out.append(local([f["geometry"]["coordinates"]])[0])
    from scipy.spatial import cKDTree

    return cKDTree(np.array(out))


def housed():
    import roads

    P, T, *_ = world()
    total = 0.0
    for i in range(-R, R):
        for j in range(-R, R):
            b = shapely.box(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL)
            h = shapely.unary_union([shapely.make_valid(P[k][1]) for k in T.query(b, predicate="intersects")])
            total += roads.area(i, j, 1).intersection(b).intersection(h).area
    return round(total, 1)


def decks(N):
    from scipy.spatial import cKDTree

    return cKDTree(np.concatenate([p["at"][p["place"] != 0] for p in N["spines"]]))


def paths(new):
    import runpy

    import drives

    return json.loads(drives.drives() if new else runpy.run_path(str(HERE / "cache/st1_drives_old.py"))["drives"]())


def report(C, N, new, name):
    from streets import rays

    print("==", name)
    at, nr, k, tag = stations(N["spines"], N["edges"])
    K = kerb(C, at, nr)
    next_ = np.r_[(tag[1:, 0] == tag[:-1, 0]) & (tag[1:, 1] == tag[:-1, 1] + 1), False]
    out = {}
    bend = []
    miss = []
    bump = []
    sure = []
    edge = shapely.STRtree([w.boundary for w in N["walks"]])
    known = []
    for s in (0, 1):
        q = at + nr * (1 if s == 0 else -1) * K[s][:, None]
        on = np.zeros(len(q), bool)
        ok = np.flatnonzero(np.isfinite(q).all(1))
        on[ok[edge.query(shapely.points(q[ok]), predicate="dwithin", distance=0.35)[0]]] = True
        known.append(on | np.r_[on[1:], False])
        v = np.roll(q, -1, 0) - q
        a = np.degrees(np.arctan2(v[:, 1], v[:, 0]) - np.arctan2(*(np.roll(at, -1, 0) - at).T[::-1]))
        a = np.abs((a + 180) % 360 - 180)
        bend.append(np.where(next_, a, np.nan))
        sure.append((k[:, 2 + s] > 0) & np.r_[k[1:, 2 + s] > 0, False])
        miss.append(np.where(k[:, 2 + s] > 0, np.abs(K[s] - k[:, s]), np.nan))
        z = C.height(q)
        two = next_ & np.roll(next_, -1)
        bump.append(np.where(two, np.abs(z - 2 * np.roll(z, -1) + np.roll(z, -2)) * 100, np.nan))
    pc = lambda v, q: round(float(np.nanpercentile(np.concatenate(v), q)), 2)
    gap = [(K[s] > k[:, s] + 0.2) | np.r_[K[s][1:] > k[1:, s] + 0.2, False] for s in (0, 1)]
    loose = [np.where(m | w | (g if new else False), np.nan, b) for m, g, b, w in zip(sure, gap, bend, known)]
    print(
        "kerbs on the edge of a surveyed sidewalk are not guesses:",
        sum(int((w & ~m).sum()) for w, m in zip(known, sure)),
        "stations; guessed",
        sum(int((~np.isnan(v)).sum()) for v in loose),
    )
    print(
        "openings of driveways and side roads left out of the guessed kerbs:",
        sum(int((g & ~m).sum()) for g, m in zip(gap, sure)) if new else 0,
        "stations",
    )
    out["guessed kerb bend p95, degrees in 2 m"] = pc(loose, 95)
    print("guessed kerbs, bend p50/p95/p99", pc(loose, 50), pc(loose, 95), pc(loose, 99), "worst", worst(loose[0], at))
    out["kerb miss p95, m"] = pc(miss, 95)
    out["height bump p95, cm in 4 m"] = pc(bump, 95)
    print("kerb bend p50/p95/p99", pc(bend, 50), pc(bend, 95), pc(bend, 99), "worst", worst(bend[0], at))
    print("kerb against the survey p50/p95", pc(miss, 50), pc(miss, 95), "worst", worst(miss[0], at))
    print(
        "height bump along the kerb p50/p95/p99 cm",
        pc(bump, 50),
        pc(bump, 95),
        pc(bump, 99),
        "worst",
        worst(bump[0], at),
    )
    out["road in houses, m2"] = housed() if new else 0.0
    both = cv2.resize(C.solid.astype(np.uint8), None, fx=2, fy=2, interpolation=cv2.INTER_NEAREST) > 0
    hit = (C.drive > 0.3) & both
    v, u = np.nonzero(hit)
    blocks = {}
    for a, b in zip((u / 256).astype(int) - R, (v / 256).astype(int) - R):
        blocks[a, b] = blocks.get((a, b), 0) + 0.25
    print(
        "road inside houses, by exact shape",
        out["road in houses, m2"],
        "m2; by 1 m raster",
        round(float(hit.sum() / 4)),
        "m2, worst blocks",
        sorted(((round(m), c) for c, m in blocks.items()), reverse=True)[:4],
    )
    real = C.trees[C.trees[:, 5] == 0]
    d = C.road(real[:, :2])
    out["trees on road"] = int((d > 0.1).sum())
    print("trees on the road", out["trees on road"], "of", len(real), worst(d, real, 4))
    t = C.things[np.isin(C.things[:, 3], (0, 1, 2, 3, 4, 7, 11))]
    t = t[t[:, 2] - C.height(t[:, :2]) < 2]
    d = C.road(t[:, :2])
    out["things on road"] = int((d > 0.1).sum())
    print(
        "lamps, benches, racks, bins, hydrants, stops on the road", out["things on road"], "of", len(t), worst(d, t, 4)
    )
    S = shops()
    wide = []
    N["walks"] if not new else None
    B = [p for _, p, _ in world()[0]]
    near = S.query(at)[0] < 16
    for s in (0, 1):
        way = nr[near] * (1 if s == 0 else -1)
        q = at[near] + way * K[s][near][:, None]
        o = np.arange(0.3, 7.0, 0.1)
        if new:
            import roads

            pts = (q[:, None] + way[:, None] * o[None, :, None]).reshape(-1, 2)
            on = np.zeros(len(pts), bool)
            c = np.floor(np.nan_to_num(pts) / CELL).astype(int)
            for i, j in np.unique(c, axis=0):
                m = (c == (i, j)).all(1)
                g = roads.area(int(i), int(j), 2)
                shapely.prepare(g)
                on[m] = shapely.contains_xy(g, pts[m, 0], pts[m, 1])
            on = on.reshape(len(q), -1)
            w = np.where(on.all(1), 7.0, o[np.argmin(on, 1)])
            w = np.where(on[:, 1], w, 0)
        else:
            h = rays(np.nan_to_num(q), way, B, 12)
            w = np.minimum(3.4, h)
        wide.append(w)
    wide = np.array(wide)
    have = wide > 0
    thin = have & (wide < 1.8)
    out["narrow sidewalk at shops, %"] = round(float(100 * thin.sum() / have.sum()), 1)
    spot = np.where(thin, 1.8 - wide, np.nan).max(0)
    order = np.argsort(-np.nan_to_num(spot, nan=-1))
    picked = []
    for q in order:
        if len(picked) < 10 and np.isfinite(spot[q]) and all(np.hypot(*(at[near][q] - p[:2])) > 40 for p in picked):
            picked.append(np.r_[at[near][q], np.where(have[:, q], wide[:, q], 9).min()])
    print(
        "sidewalks at shops: median",
        round(float(np.median(wide[have])), 1),
        "m, narrower than 1.8 m",
        out["narrow sidewalk at shops, %"],
        "%, none at all",
        round(100 * float((~have).mean()), 1),
        "%, worst ten",
        [(round(a), round(b), round(c, 1)) for a, b, c in picked],
    )
    D = paths(new)
    high = decks(N)
    bad = tot = 0
    far = []
    for a, b, f, back, wd, _, rk, up, _, *xy in D["ways"]:
        if up or rk < 0:
            continue
        p = np.array(xy).reshape(-1, 2)
        if (np.abs(p) > R * CELL - 20).any():
            continue
        l = shapely.LineString(p)
        s = np.arange(D["trim"][a], l.length - D["trim"][b], 2.0)
        if len(s) < 2:
            continue
        q = shapely.get_coordinates(shapely.line_interpolate_point(l, s))
        q = q[high.query(q)[0] > 5]
        if len(q) < 2:
            continue
        e = np.gradient(q, axis=0)
        e /= np.hypot(*e.T)[:, None] + 1e-9
        right = np.c_[e[:, 1], -e[:, 0]]
        total = (f + back) * wd
        for n in range(f + back):
            v = C.road(q + right * ((n + 0.5) * wd - total / 2))
            tot += len(v)
            bad += int((v < 0.9).sum())
            far.append((float(-v.min()), *q[v.argmin()].round()))
    out["car path off road, %"] = round(100 * bad / max(tot, 1), 2)
    far.sort(reverse=True)
    print(
        "car lanes closer than 0.9 m to the kerb or off the road",
        out["car path off road, %"],
        "%, worst",
        [(int(x), int(y), round(d, 1)) for d, x, y in far[:5]],
    )
    lane = sorted(
        (w[4], *map(int, w[9:11]), shapely.LineString(np.array(w[9:]).reshape(-1, 2)).length)
        for w in D["ways"]
        if w[6] >= 0
    )
    long = sum(v[3] for v in lane)
    out["lanes under 2.4 m, % of length"] = round(100 * sum(v[3] for v in lane if v[0] < 2.4) / long, 2)
    print(
        "lanes under 2.4 m",
        out["lanes under 2.4 m, % of length"],
        "% of the length, narrowest (metres, x, y)",
        [v[:3] for v in lane[:8]],
    )
    print("block", round(float(np.mean(C.size)) / 1000, 1), "kB,", round(float(np.median(C.ms))), "ms")
    return out


if __name__ == "__main__":
    N = pickle.loads((HERE / "cache/st1_net.pkl").read_bytes())
    got = {}
    for name, prefix, scale, new in (("before", "t29", 16, False), ("now", "t32", 32, True)):
        if name in sys.argv[1:] or len(sys.argv) < 2:
            got[name] = report(City(prefix, scale), N, new, name)
    print("== limits")
    for k, most in LIMIT.items():
        print(
            f"{k:34s}",
            *[f"{n} {v[k]:<8}" for n, v in got.items()],
            "limit",
            most,
            "" if "now" not in got else "ok" if got["now"][k] <= most else "TOO HIGH",
        )
    sys.exit(any(got.get("now", {}).get(k, 0) > m for k, m in LIMIT.items()))
