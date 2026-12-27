import base64
import io
import json
import math
import os
import pathlib
import sys

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
import time

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, median_filter
from scipy.spatial import cKDTree

t0 = time.time()
t, photo = sys.argv[1:3]
ride = json.load(open(WORKSHOP / f"grow/page/{t}-relief.json"))
L = np.load(WORKSHOP / "lidar/block.npz")
p = L["p"]
p = p[(p[:, 3] != 7)]
G = L["ride"]
mx, my = L["mid"]
P = np.array([s["p"] for s in ride["shots"]])
a = P[:, [2, 0]]
g = G - [mx, my]
ac, gc = a.mean(0), g.mean(0)
U, _, Vt = np.linalg.svd((a - ac).T @ (g - gc))
D = np.diag([1, np.sign(np.linalg.det(Vt.T @ U.T))])
R = Vt.T @ D @ U.T
T = gc - R @ ac
print(
    "GPS against rebuilt ride, typical miss",
    round(float(np.median(np.linalg.norm((R @ a.T).T + T - g, axis=1))), 2),
    "m",
)
rng = np.random.default_rng(1)
W = []
for s in ride["shots"]:
    z = np.asarray(Image.open(io.BytesIO(base64.b64decode(s["z"].split(",")[1])))).astype(float)
    inv = (z[..., 0] * 256 + z[..., 1]) / 65535
    h, w = inv.shape
    v, u = np.where(inv > 1 / 45)
    k = rng.choice(len(u), 2500)
    u, v = u[k], v[k]
    Z = 1 / inv[v, u]
    K = np.c_[
        ((u + 0.5) / w * ride["w"] - ride["cx"]) / ride["f"] * Z,
        ((v + 0.5) / h * ride["h"] - ride["cy"]) / ride["f"] * Z,
        Z,
    ]
    W.append(K @ np.array(s["r"]).reshape(3, 3) + np.array(s["p"]))
W = np.concatenate(W)
q = p[:, :3] - [mx, my, 0]
near = q[(np.abs(q[:, 0]) < 110) & (np.abs(q[:, 1]) < 110)]
gr = p[p[:, 3] == 2][:, :3] - [mx, my, 0]
gt = cKDTree(gr[:, :2])
cam = (R @ a.T).T + T
road = np.median(gr[gt.query(cam)[1], 2])
wall = near[(near[:, 2] > road + 2.5) & (near[:, 2] < road + 14)]
wt = cKDTree(wall[:, :2])
low = np.percentile(W[:, 1], 4)
M = W[(W[:, 1] > low + 2.5) & (W[:, 1] < low + 14)][:, [2, 0]]


def miss(R, T):
    return np.median(wt.query((R @ M.T).T + T)[0])


before = miss(R, T)
best = (before, R, T)
for deg in np.arange(-4, 4.1, 2):
    for dx in np.arange(-3, 3.1, 1.5):
        for dy in np.arange(-3, 3.1, 1.5):
            c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
            r = np.array([[c, -s], [s, c]]) @ R
            tt = T + [dx, dy] + (R - r) @ ac
            e = miss(r, tt)
            if e < best[0]:
                best = (e, r, tt)
_, R, T = best
for _ in range(40):
    x = (R @ M.T).T + T
    d, j = wt.query(x)
    k = d < np.quantile(d, 0.6)
    A, B = M[k], wall[j[k], :2]
    ca, cb = A.mean(0), B.mean(0)
    U, _, Vt = np.linalg.svd((A - ca).T @ (B - cb))
    D = np.diag([1, np.sign(np.linalg.det(Vt.T @ U.T))])
    R = Vt.T @ D @ U.T
    T = cb - R @ ca
print(
    "photo walls against lidar walls: before",
    round(float(before), 2),
    "m, after",
    round(float(miss(R, T)), 2),
    "m, moved",
    (np.round((R @ ac + T) - gc, 1)).tolist(),
)
pt = cKDTree(P[:, [2, 0]])
dd, jj = pt.query(W[:, [2, 0]])
F = W[(dd > 2.5) & (dd < 6.5) & (W[:, 1] < P[jj, 1] - 0.7)]
x = (R @ F[:, [2, 0]].T).T + T
e = gr[gt.query(x)[1], 2] - F[:, 1]
up = float(np.median(e))
print(
    "street heights differ by",
    round(float(np.median(np.abs(e - up))), 2),
    "m, camera above street",
    round(float(np.median(P[:, 1] + up - gr[gt.query(cam)[1], 2])), 2),
    "m, points",
    len(F),
)
N, S = 560, 0.5
ix = ((q[:, 0] + 140) / S).astype(int)
iy = ((q[:, 1] + 140) / S).astype(int)
ok = (ix >= 0) & (ix < N) & (iy >= 0) & (iy < N)
H = np.full((N, N), -1e9)
np.maximum.at(H, (iy[ok], ix[ok]), q[ok, 2])
hole = H < 0
H = H[tuple(distance_transform_edt(hole, return_indices=True)[1])]
H = median_filter(H, 3)
near_ride = np.zeros((N, N), bool)
rd = cKDTree((R @ a.T).T + T)
yy, xx = np.mgrid[0:N, 0:N]
near_ride = (rd.query(np.c_[(xx.ravel() + 0.5) * S - 140, (yy.ravel() + 0.5) * S - 140])[0] < 7).reshape(N, N)
g0 = gr[gt.query(np.c_[(xx.ravel() + 0.5) * S - 140, (yy.ravel() + 0.5) * S - 140])[1], 2].reshape(N, N)
H = np.where(near_ride, g0, H)
json.dump(
    {
        "n": N,
        "s": S,
        "low": float(H.min()),
        "h": base64.b64encode(((H - H.min()) * 100).astype("<u2").tobytes()).decode(),
        "r": R.tolist(),
        "t": T.tolist(),
        "up": up,
        "air": "data:image/jpeg;base64," + base64.b64encode(open(photo, "rb").read()).decode(),
    },
    open(WORKSHOP / f"grow/page/{t}-city.json", "w"),
)
print(round(time.time() - t0, 1), "s, empty cells filled", round(100 * float(hole.mean()), 1), "%")
