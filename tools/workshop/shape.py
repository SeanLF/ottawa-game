import json
import math
import os
import pathlib
import sys
import time

import cv2
import numpy as np
import shapely
from pyproj import Transformer
from scipy.ndimage import distance_transform_edt, gaussian_filter, median_filter
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Ro

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
t0 = time.time()
d = pathlib.Path(sys.argv[1])
L = np.load(WORKSHOP / "lidar/block.npz")
p = L["p"]
mx, my = L["mid"]
p = p[p[:, 3] != 7]
q = p[:, :3] - [mx, my, 0]
N, S = 560, 0.5


def grid(a, f, fill):
    ix, iy = ((a[:, 0] + 140) / S).astype(int), ((a[:, 1] + 140) / S).astype(int)
    ok = (ix >= 0) & (ix < N) & (iy >= 0) & (iy < N)
    H = np.full((N, N), fill, float)
    f.at(H, (iy[ok], ix[ok]), a[ok, 2])
    bad = H == fill
    return H[tuple(distance_transform_edt(bad, return_indices=True)[1])]


g = grid(q[p[:, 3] == 2], np.minimum, 1e9)
g = gaussian_filter(median_filter(g, 9), 2)
H = median_filter(grid(q, np.maximum, -1e9), 3) - g
T = Transformer.from_crs(4326, 2959, always_xy=True)
B = []
for e in json.load(open(WORKSHOP / "lidar/osm.json"))["elements"]:
    if e["type"] != "way" or len(e["geometry"]) < 4:
        continue
    x, y = T.transform([v["lon"] for v in e["geometry"]], [v["lat"] for v in e["geometry"]])
    P = shapely.Polygon(np.c_[x, y] - [mx, my]).buffer(0).simplify(0.25)
    if P.geom_type == "Polygon" and P.intersects(shapely.box(-138, -138, 138, 138)):
        B.append(({**e["tags"], "osm": e["id"]}, P))


def cells(P, k=1):
    m = np.zeros((N * k, N * k), np.uint8)
    [
        cv2.fillPoly(m, [np.round((np.array(o.exterior.coords) + 140) / S * k * 16).astype(np.int32)], 1, shift=4)
        for o in getattr(P, "geoms", [P])
        if not o.is_empty
    ]
    return m > 0


high = (H > 4).astype(float)
shifts = []
for tags, P in B:
    m = cells(P)
    ring = cells(P.buffer(2.5)) & ~cells(P.buffer(0.5))
    inn = m & ~cells(P.buffer(-2.5))
    yi, xi = np.where(inn)
    yr, xr = np.where(ring)
    best = (-9, 0, 0)
    if len(yi) < 20:
        continue
    for a in range(-6, 7):
        for b in range(-6, 7):
            s = (
                high[(yi + a).clip(0, N - 1), (xi + b).clip(0, N - 1)].mean()
                - high[(yr + a).clip(0, N - 1), (xr + b).clip(0, N - 1)].mean()
                - 0.004 * (abs(a) + abs(b))
            )
            if s > best[0]:
                best = (s, a, b)
    shifts.append(best)
sh = np.median([s[1:] for s in shifts if s[0] > 0.4], axis=0) * S
print("map against lidar: shift east", sh[1], "north", sh[0], "m from", sum(s[0] > 0.4 for s in shifts), "buildings")
B = [(t, shapely.affinity.translate(P, sh[1], sh[0])) for t, P in B]
cover = np.any([cells(P.buffer(1.5)) for _, P in B], axis=0)
print(
    "tall lidar area not on the map",
    round(float(((H > 6) & ~cover).sum() * S * S)),
    "m2 of",
    round(float((H > 6).sum() * S * S)),
)
r = np.load(d / "rig.npz")
W0, C0, G, X, see, n = r["W"], r["C"], r["G"], r["X"], r["see"], r["n"]
K = np.load(d / "what.npz")["what"]
votes = np.zeros((len(X), 19))
hh, ww = K.shape[1:]
np.add.at(
    votes,
    (
        see[:, 1].astype(int),
        K[see[:, 0].astype(int), see[:, 3].astype(int).clip(0, hh - 1), see[:, 2].astype(int).clip(0, ww - 1)],
    ),
    1,
)
lab = votes.argmax(1)
good = n >= 3
up = -W0[:, 1].mean(0)
up /= np.linalg.norm(up)
Q = Ro.align_vectors([[0, 0, 1]], [up])[0].as_matrix()
c = C0 @ Q.T
a, b = c[:, :2] - c[:, :2].mean(0), G - G.mean(0)
U, D, Vt = np.linalg.svd(b.T @ a)
F = np.diag([1, np.sign(np.linalg.det(U @ Vt))])
R2 = U @ F @ Vt
s = float((D * np.diag(F)).sum() / (a**2).sum())
R = np.eye(3)
R[:2, :2] = R2
R = R @ Q
t = np.r_[G.mean(0) - s * (R @ C0.mean(0))[:2], 0.0]
at = lambda M, x, y: M[((y + 140) / S).astype(int).clip(0, N - 1), ((x + 140) / S).astype(int).clip(0, N - 1)]
fl = X[good & np.isin(lab, [0, 1])]
wl = X[good & np.isin(lab, [2, 3])]
x = s * fl @ R.T + t
near = np.linalg.norm(x[:, None, :2] - G[None], axis=2).min(1) < 18
fl = fl[near]
x = x[near]
t[2] = np.median(at(g, x[:, 0], x[:, 1]) - x[:, 2])
ride = shapely.LineString(G)
E = np.concatenate(
    [
        np.stack([np.array(P.exterior.coords)[:-1], np.array(P.exterior.coords)[1:]], 1)
        for _, P in B
        if P.distance(ride) < 45
    ]
)
x = s * wl @ R.T + t
sel = np.linalg.norm(x[:, None, :2] - G[None], axis=2).min(1) < 40
keepw = np.where(good & np.isin(lab, [2, 3]))[0][sel]
wl = wl[sel]


def lines(x):
    o = E[:, 0]
    v = E[:, 1] - o
    l2 = (v**2).sum(1)
    u = (((x[:, None] - o) * v).sum(2) / l2).clip(0, 1)
    dd = np.linalg.norm(x[:, None] - (o + u[..., None] * v), axis=2)
    return dd.min(1)


def pose(k):
    return Ro.from_rotvec(k[:3]).as_matrix() @ R, s * math.exp(k[6]), t + k[3:6]


piv = C0.mean(0)


def move(k, x):
    Rk, sk, tk = pose(k)
    return sk * (x - piv) @ Rk.T + (s * R @ piv + tk)


def cost(k):
    f, w, cc = move(k, fl), move(k, wl), move(k, C0)
    return np.r_[
        (f[:, 2] - at(g, f[:, 0], f[:, 1])) / 0.15 / np.sqrt(len(fl)),
        lines(w[:, :2]) / 0.35 / np.sqrt(len(wl)),
        (cc[:, :2] - G).ravel() / 3 / np.sqrt(len(G)),
        [k[6] / 0.02],
    ]


z = np.zeros(7)
show = lambda k, n: print(
    n,
    "ground miss",
    round(float(np.median(np.abs((lambda f: f[:, 2] - at(g, f[:, 0], f[:, 1]))(move(k, fl))))), 2),
    "m, wall miss",
    round(float(np.median(lines(move(k, wl)[:, :2]))), 2),
    "m, tilt",
    round(math.degrees(np.linalg.norm(k[:3])), 1),
    "deg, scale",
    round(math.exp(k[6]), 3),
)
show(z, "before:")
dirn = (G[-1] - G[0]) / np.linalg.norm(G[-1] - G[0])
side = np.array([-dirn[1], dirn[0]])
wl0 = wl
wl = wl[::4]
tries = []
for al in (-4, 0, 4):
    for ac in (-4, -2, 0, 2, 4):
        k = np.zeros(7)
        k[3:5] = al * dirn + ac * side
        for f in (0.08, 0.03):
            k = least_squares(
                cost,
                k,
                loss="soft_l1",
                f_scale=f,
                diff_step=1e-3,
                x_scale=[0.02, 0.02, 0.02, 1, 1, 0.3, 0.02],
                max_nfev=15,
            ).x
        w = move(k, wl)
        tries.append((float(np.mean(np.minimum(lines(w[:, :2]), 1.5))), k))
tries.sort(key=lambda x: x[0])
print(
    "best tries (mean wall miss, east, north, tilt):",
    [(round(e, 2), *k[3:5].round(1).tolist(), round(math.degrees(np.linalg.norm(k[:3])), 1)) for e, k in tries[:5]],
)
wl = wl0
z = least_squares(
    cost,
    tries[0][1],
    loss="soft_l1",
    f_scale=0.03,
    diff_step=1e-3,
    x_scale=[0.02, 0.02, 0.02, 1, 1, 0.3, 0.02],
    max_nfev=30,
).x
show(z, "after: ")
Rk, sk, _ = pose(z)
C = move(z, C0)
W = W0 @ Rk.T
w0 = move(z, wl)
near = np.array([(o, i) for o, i in zip(see[:, 1].astype(int), see[:, 0])])
own = np.zeros(len(X))
cnt = np.zeros(len(X))
np.add.at(own, near[:, 0].astype(int), near[:, 1])
np.add.at(cnt, near[:, 0].astype(int), 1)
own = own / np.maximum(cnt, 1)
wi = own[keepw]
knots = np.linspace(0, len(C) - 1, 8)
ci = np.arange(len(C))
bend = lambda k, i: np.stack([np.interp(i, knots, c) for c in k.reshape(3, 8)], 1)
cat = lambda i: np.stack([np.interp(i, ci, C[:, j]) for j in (0, 1)], 1)


def warp(k, x, i):
    e = bend(k, i)
    o = cat(i)
    v = x[:, :2] - o
    a = e[:, 2]
    return np.c_[
        o[:, 0] + e[:, 0] + np.cos(a) * v[:, 0] - np.sin(a) * v[:, 1],
        o[:, 1] + e[:, 1] + np.sin(a) * v[:, 0] + np.cos(a) * v[:, 1],
    ]


def cost2(k):
    q8 = k.reshape(3, 8)
    return np.r_[
        lines(warp(k, w0[::2], wi[::2])) / 0.35 / np.sqrt(len(w0) / 2),
        (warp(k, C, ci) - G).ravel() / 3 / np.sqrt(len(G)),
        (np.diff(q8[:2], n=2, axis=1) / 1.5).ravel() / 4,
        (np.diff(q8[2], n=2) / 0.05) / 4,
        q8[2] / 0.1 / 8,
    ]


k2 = least_squares(
    cost2,
    np.zeros(24),
    loss="soft_l1",
    f_scale=0.05,
    diff_step=1e-3,
    x_scale=np.r_[np.ones(16), np.full(8, 0.03)],
    max_nfev=40,
).x
wb = warp(k2, w0, wi)
print("after bending: wall miss", round(float(np.median(lines(wb))), 2), "m, bends", bend(k2, knots).round(2).tolist())
e = bend(k2, ci)
tall = float(np.median(C[:, 2] - at(g, C[:, 0], C[:, 1])))
C2 = warp(k2, C, ci)
C = np.c_[C2, at(g, C2[:, 0], C2[:, 1]) + tall]
ca, sa = np.cos(e[:, 2]), np.sin(e[:, 2])
Z = np.zeros((len(C), 3, 3))
Z[:, 0, 0] = ca
Z[:, 0, 1] = -sa
Z[:, 1, 0] = sa
Z[:, 1, 1] = ca
Z[:, 2, 2] = 1
W = W @ Z.transpose(0, 2, 1)
np.savez(d / "debug.npz", w=wb, f=move(z, fl), C=C, G=G, E=E)
print(
    "ride",
    round(float(np.linalg.norm(np.diff(C, axis=0), axis=1).sum()), 1),
    "m, GPS",
    round(float(np.linalg.norm(np.diff(G, axis=0), axis=1).sum()), 1),
    "m; points",
    len(fl),
    "ground",
    len(wl),
    "wall; camera height",
    round(float(np.median(C[:, 2] - at(g, C[:, 0], C[:, 1]))), 2),
    "m",
    round(time.time() - t0, 1),
    "s",
)
faces = []
caps = []


def walls(P, z0, z1, b):
    P = shapely.geometry.polygon.orient(P, 1.0)
    v = np.array(P.exterior.coords)
    for a, c in zip(v[:-1], v[1:]):
        if np.linalg.norm(c - a) > 0.3:
            faces.append([*a, *c, z0, z1, b])


for b, (tags, P) in enumerate(B):
    m = cells(P.buffer(-0.6))
    hs = H[m]
    hs = hs[hs > 2.8]
    floor = float(np.percentile(g[cells(P)], 10)) if cells(P).any() else 0.0
    if len(hs) < 30:
        continue
    hist = np.convolve(np.bincount(hs.astype(int), minlength=110), [1, 1, 1], "same")
    lv = []
    for k in np.argsort(-hist):
        if hist[k] * S * S < max(40, 0.06 * len(hs) * S * S):
            break
        if all(abs(k - l) >= 4 for l in lv):
            lv.append(int(k))
    lv = sorted(lv) or [int(np.median(hs))]
    lv = [float(np.median(hs[np.abs(hs - l - 0.5) < 2])) for l in lv]
    walls(P, floor - 1, floor + lv[0], b)
    caps.append((P, floor + lv[0], b))
    for lo, hi in zip(lv[:-1], lv[1:]):
        k = (H > (lo + hi) / 2) & cells(P.buffer(0.5))
        k = cv2.resize(k.astype(np.uint8), None, fx=4, fy=4, interpolation=cv2.INTER_NEAREST)
        k = cv2.morphologyEx(cv2.morphologyEx(k, cv2.MORPH_OPEN, np.ones((13, 13))), cv2.MORPH_CLOSE, np.ones((13, 13)))
        for o in cv2.findContours(k, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
            if len(o) < 8:
                continue
            cut = shapely.Polygon((o[:, 0] + 0.5) / 4 * S - 140).buffer(0).simplify(1.1).intersection(P)
            for O in getattr(cut, "geoms", [cut]):
                if O.geom_type == "Polygon" and O.area > 30:
                    walls(O, floor + lo, floor + hi, b)
                    caps.append((O, floor + hi, b))
tri = []
for P, zz, b in caps:
    for q3 in shapely.constrained_delaunay_triangles(P).geoms:
        tri.append([*np.array(shapely.geometry.polygon.orient(q3, 1.0).exterior.coords)[:3].ravel(), zz, b])
solid = np.any([cells(P) for _, P in B], axis=0)
np.savez(
    d / "shape.npz",
    faces=np.array(faces),
    tri=np.array(tri),
    ground=g,
    solid=solid,
    C=C,
    W=W,
    names=[t.get("name", "") for t, _ in B],
    ids=[t["osm"] for t, _ in B],
    mid=[mx, my],
)
print(len(B), "buildings", len(faces), "walls", len(tri), "roof pieces", round(time.time() - t0, 1), "s")
