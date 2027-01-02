import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parents[2] / "builder"), str(HERE)]
import cv2
import numpy as np
import shapely
from rule import F, home, level, mid, top
from scipy.spatial import cKDTree

from land import world

box = [float(q) for q in sys.argv[2:6]]
s = dict(np.load(home / "start.npz"))
at, tone, up = s["at"], s["colour"], s["normal"]
x0, y0, x1, y1 = np.array(box) + (-20, -20, 20, 20)
zone = shapely.box(x0, y0, x1, y1)
houses = shapely.union_all([e[1] for e in world()[0] if e[1].intersects(zone)])
near = (at[:, 0] + mid[0] > x0) & (at[:, 0] + mid[0] < x1) & (at[:, 1] + mid[1] > y0) & (at[:, 1] + mid[1] < y1)
at, tone, up = at[near], tone[near], up[near]
new = {k: [] for k in ("at", "normal", "colour", "size")}


def add(p, n, seen, colours, size, name, reach):
    d, k = cKDTree(seen).query(p, k=12, workers=3)
    w = 1 / (d + 0.3)
    c = (colours[k] * w[..., None]).sum(1) / w.sum(1)[:, None]
    ok = d[:, 0] < reach
    (
        new["at"].append(p[ok]),
        new["normal"].append(np.broadcast_to(n, p.shape)[ok]),
        new["colour"].append(c[ok]),
        new["size"].append(np.full(ok.sum(), size)),
    )
    return int(ok.sum())


g = level(at[:, 0] + mid[0], at[:, 1] + mid[1]) - mid[2]
low = (np.abs(at[:, 2] - g) < 0.35) & (up[:, 2] > 0.8)
cell = 0.25
wide, tall = int((x1 - x0) / cell), int((y1 - y0) / cell)
full = np.zeros((tall, wide), np.uint8)
full[
    np.clip(((at[low, 1] + mid[1] - y0) / cell).astype(int), 0, tall - 1),
    np.clip(((at[low, 0] + mid[0] - x0) / cell).astype(int), 0, wide - 1),
] = 1
full = cv2.morphologyEx(full, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
x, y = [q.ravel() for q in np.meshgrid(np.arange(x0, x1, 0.1) + 0.05, np.arange(y0, y1, 0.1) + 0.05)]
free = (
    full[np.clip(((y - y0) / cell).astype(int), 0, tall - 1), np.clip(((x - x0) / cell).astype(int), 0, wide - 1)] == 0
)
x, y = x[free], y[free]
out = ~shapely.contains_xy(houses, x, y)
x, y = x[out], y[out]
p = np.c_[x - mid[0], y - mid[1], level(x, y) - mid[2]]
blocked = at[(at[:, 2] - g > 0.5) & (at[:, 2] - g < 2.5)]
print(
    "ground seen",
    round(float(full.mean()) * 100),
    "% of the box; ground added",
    add(p, (0, 0, 1), at[low], tone[low], 0.1, "ground", 12),
)
tree, count = cKDTree(at), 0
middle = F.mean(1) + mid[:2]
for n in np.flatnonzero(
    (middle[:, 0] > x0 - 40) & (middle[:, 0] < x1 + 40) & (middle[:, 1] > y0 - 40) & (middle[:, 1] < y1 + 40)
):
    a, b = F[n]
    long = np.linalg.norm(b - a)
    if long < 1:
        continue
    foot = level(np.array([(a + b)[0] / 2 + mid[0]]), np.array([(a + b)[1] / 2 + mid[1]]))[0] - mid[2]
    if top[n] - foot < 2.5:
        continue
    u, v = [q.ravel() for q in np.meshgrid(np.arange(0.08, long, 0.16), np.arange(foot + 0.08, top[n] - 0.3, 0.16))]
    p = np.c_[a + (b - a) * (u / long)[:, None], v]
    side = np.array([(b - a)[1], -(b - a)[0], 0]) / long
    if houses.contains(shapely.Point(*((a + b) / 2 + mid[:2] + side[:2] * 0.4))):
        side = -side
    if houses.contains(shapely.Point(*((a + b) / 2 + mid[:2] + side[:2] * 0.4))):
        continue
    flat = np.abs((at[:, :2] - a) @ side[:2]) < 1
    flat &= (
        ((at[:, :2] - a) @ (b - a) / long > -1)
        & ((at[:, :2] - a) @ (b - a) / long < long + 1)
        & (at[:, 2] > foot + 0.3)
    )
    if flat.sum() < 400:
        continue
    d, _ = cKDTree(at[flat]).query(p, k=1, workers=3)
    p = p[d > 0.9]
    if len(p):
        count += add(p, side, at[flat], tone[flat], 0.16, "wall", 9)
print("wall added", count)
new = {k: np.concatenate(v).astype(np.float32) for k, v in new.items()}
np.savez(home / "fill.npz", **new)
print({k: v.shape for k, v in new.items()})
