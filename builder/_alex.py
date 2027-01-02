import numpy as np
import shapely

import bridges
import land  # noqa: F401

B, G, T = bridges.cover()


def axis(q):
    c = np.array(q.minimum_rotated_rectangle.exterior.coords)[:4]
    e = [(np.hypot(*(c[(k + 1) % 4] - c[k])), k) for k in range(4)]
    k = max(e)[1]
    u = c[(k + 1) % 4] - c[k]
    return c[k], u / np.hypot(*u), max(e)[0]


for k, b in enumerate(B):
    q = G[k]
    x1, y1, x2, y2 = q.bounds
    yy, xx = np.mgrid[y1 + 0.5 : y2, x1 + 0.5 : x2]
    p = np.c_[xx.ravel(), yy.ravel()]
    p = p[shapely.contains_xy(q.buffer(-1), p[:, 0], p[:, 1])]
    if len(p) < 200:
        continue
    g, s = bridges.sample(p)
    o, u, L = axis(q)
    d = (p - o) @ u
    w = (p - o) @ np.array([-u[1], u[0]])
    bins = (d // 10).astype(int)
    lo = [np.percentile(s[bins == i], 10) for i in range(bins.max() + 1) if (bins == i).sum() > 10]
    hi = [np.percentile(s[bins == i], 97) for i in range(bins.max() + 1) if (bins == i).sum() > 10]
    rise = np.array(hi) - np.array(lo)
    if (rise > 4).mean() > 0.25:
        print(k, b["name"], "len", round(L), "tall share", round((rise > 4).mean(), 2))
    if "Alexandra" in b["name"] or "Interprov" in b["name"]:
        for i in range(0, bins.max() + 1, 2):
            m = bins == i
            print(i * 10, np.round(np.percentile(s[m], [2, 10, 25, 50, 75, 97]), 1), "width", round(np.ptp(w[m])))
