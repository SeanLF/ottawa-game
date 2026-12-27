import collections
import json
import sys

import numpy as np
import shapely
from scipy.spatial import cKDTree

BODY, STEP = 2.3, 2.0


def lanes(w, trim):
    q = shapely.LineString(np.array(w[9:]).reshape(-1, 2))
    a, b = trim[w[0]], trim[w[1]]
    if q.length - a - b < 0.5:
        return
    s = np.arange(a, q.length - b + 1e-6, STEP)
    p, u = (shapely.get_coordinates(shapely.line_interpolate_point(q, np.clip(s + d, 0, q.length))) for d in (0, 0.5))
    v = shapely.get_coordinates(shapely.line_interpolate_point(q, np.clip(s - 0.5, 0, q.length)))
    t = u - v
    t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]
    side = np.c_[t[:, 1], -t[:, 0]]
    for k in range(w[2] + w[3]):
        yield p + side * ((k + 0.5 - (w[2] + w[3]) / 2) * w[4])


def spots(D, cars=True):
    P, W = [], []
    for k, w in enumerate(D["ways"]):
        if w[6] < 0 and cars:
            continue
        for l in lanes(w, D["trim"]):
            P.append(l)
            W.append(np.full(len(l), k))
    P, W = np.concatenate(P), np.concatenate(W)
    out = collections.defaultdict(list)
    for a, b in cKDTree(P).query_pairs(BODY):
        i, j = sorted((int(W[a]), int(W[b])))
        u, v = D["ways"][i], D["ways"][j]
        if i == j or u[7] != v[7] or (u[6] < 0 and v[6] < 0) or any(D["trim"][n] == 0 and n in v[:2] for n in u[:2]):
            continue
        out[i, j].append(P[a])
    return {k: np.array(v) for k, v in out.items()}


if __name__ == "__main__":
    D = json.load(open(sys.argv[1]))
    S = spots(D)
    T = collections.Counter()
    rows = []
    for (i, j), p in S.items():
        u, v = D["ways"][i], D["ways"][j]
        c = p.mean(0)
        same = sorted(set(u[:2]) & set(v[:2]))
        far = float(np.hypot(*c))
        why = "share a node" if same else "share none"
        T[why, "inner" if far < 1300 else "outer"] += 1
        rows.append(
            (round(far), len(p), i, j, why, [round(D["trim"][n], 1) for n in same], c.round().tolist(), u[2:8], v[2:8])
        )
    print(len(S), "pairs", dict(T))
    [print(*r) for r in sorted(rows)[: int(sys.argv[2]) if len(sys.argv) > 2 else 30]]
