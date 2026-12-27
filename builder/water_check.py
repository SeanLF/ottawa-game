import base64
import json
import sys

import land
import numpy as np

import water

CELL = land.CELL
floats = lambda s, n: np.frombuffer(base64.b64decode(s), "<f4").reshape(-1, n)


def block(i, j):
    f = land.HERE / f"cache/t34_{i}_{j}.json"
    if not f.exists():
        return None
    d = json.loads(f.read_bytes())
    return d if "shore" in d else None


def ground(d, x, y):
    n = d["n"]
    g = np.frombuffer(base64.b64decode(d["ground"]), "<f4").reshape(n, n)
    u, v = (x - d["i"] * CELL) / 2, (y - d["j"] * CELL) / 2
    a, b = np.clip(u.astype(int), 0, n - 2), np.clip(v.astype(int), 0, n - 2)
    p, q = u - a, v - b
    low = p + q <= 1
    return np.where(
        low,
        g[b, a] * (1 - p - q) + g[b, a + 1] * p + g[b + 1, a] * q,
        g[b + 1, a + 1] * (p + q - 1) + g[b + 1, a] * (1 - p) + g[b, a + 1] * (1 - q),
    )


def cut_edge(d, p, lev):
    import cv2

    m = cv2.imdecode(np.frombuffer(base64.b64decode(d["mask"].split(",")[1]), np.uint8), 1)[..., 0].astype(float)
    out = np.zeros(len(p))
    for a in np.linspace(0, 2 * np.pi, 12, endpoint=False):
        for r in (0, 0.5, 1, 1.5, 2, 2.5, 3):
            q = p + r * np.array([np.cos(a), np.sin(a)])
            u, v = (((q - [d["i"] * CELL, d["j"] * CELL]) * 2).astype(int)).T
            ok = (u >= 0) & (v >= 0) & (u < m.shape[1]) & (v < m.shape[0])
            w = np.zeros(len(p))
            w[ok] = m[v[ok], u[ok]]
            edge = ok & (w > 122) & (w <= 131)
            if edge.any():
                out[edge] = np.maximum(out[edge], ground(d, *q[edge].T) - lev[edge])
    return out


def worst(name, at, miss, limit, left):
    if not len(miss):
        print("none ", name)
        return 0
    k = np.argsort(-miss)[:5]
    bad = miss > limit
    print(
        "FAIL" if bad.mean() > left else "ok  ",
        name,
        f"{bad.sum()} of {len(miss)} over {limit}, middle {np.median(miss):.2f}",
        [(round(float(at[q, 0])), round(float(at[q, 1])), round(float(miss[q]), 2)) for q in k],
    )
    return int(bad.mean() > left)


def main():
    far = float(sys.argv[1]) if len(sys.argv) > 1 else 9e9
    B = {
        (i, j): d
        for i in range(-18, 18)
        for j in range(-18, 18)
        if np.hypot((i + 0.5) * CELL - 150, (j + 0.5) * CELL - 450) < far and (d := block(i, j))
    }
    at, over, under, room = [], [], [], []
    for r in water.runs():
        for off, side in ((0.75, 0), (1.6, 1)):
            p = r.at + r.out * off
            c = np.floor(p / CELL).astype(int)
            for q in {tuple(x) for x in c}:
                if q not in B:
                    continue
                k = (c == q).all(1)
                h = ground(B[q], *p[k].T) - r.top[k]
                at.append(p[k])
                (over if side == 0 else under).append(np.maximum(0, h) if side == 0 else np.abs(h))
                (under if side == 0 else over).append(np.zeros(k.sum()))
        room.append(np.c_[r.at, r.top - r.level, np.full(len(r.at), r.sort)])
    at, over, under = np.vstack(at), np.concatenate(over), np.concatenate(under)
    R = np.vstack(room)
    fails = worst("ground stands above the coping", at, over, 0.12, 0.01) + worst(
        "step or hole behind the coping", at, under, 0.35, 0.03
    )
    P, over2 = [], []
    A, T = water.edges()
    for q in water.water().Q:
        for ring in [q.exterior, *q.interiors]:
            p = water.shapely.get_coordinates(
                water.shapely.line_interpolate_point(ring, np.arange(0, ring.length, 12.0))
            )
            p = p[
                np.isin(
                    np.arange(len(p)),
                    T.query(water.shapely.points(p), predicate="dwithin", distance=4.0)[0],
                    invert=True,
                )
            ]
            if not len(p):
                continue
            c = np.floor(p / CELL).astype(int)
            lev = water.level(p)
            for t in {tuple(x) for x in c}:
                if t in B:
                    k = (c == t).all(1) & np.isfinite(lev)
                    P.append(p[k])
                    over2.append(cut_edge(B[t], p[k], lev[k]))
    fails += worst("ground is above the water where it is cut away", np.vstack(P), np.concatenate(over2), 0.1, 0.02)
    C = R[R[:, 3] == water.CANAL]
    fails += worst(
        "canal water is not 0.3 to 1.7 m under the edge", C, np.maximum(0.3 - C[:, 2], C[:, 2] - 1.7), 0, 0.01
    )
    f = water.water().flights[0]
    z = [water.f_level(f, k) for k in range(-1, len(f.walls))]
    lifts = np.diff(z)
    print("lifts", lifts.round(2), "sum", round(sum(lifts), 1))
    fails += int((lifts < 1.8).any() or (lifts > 3.8).any())
    for k, wall in enumerate(f.walls):
        drop = wall - water.f_level(f, k)
        shared = k + 1 < len(f.walls) and f.walls[k + 1] - wall < 1
        good = 0.3 <= drop <= 1.2 or shared and drop <= 5
        print(
            "ok  " if good else "FAIL",
            f"chamber {k + 1}: wall {wall:.2f}, water {drop:.2f} below",
            '"one lift down, next chamber has the same wall top"' if drop > 1.2 else "",
        )
        fails += not good
    return fails


if __name__ == "__main__":
    sys.exit(min(1, main()))
