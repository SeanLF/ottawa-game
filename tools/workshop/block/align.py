import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / "builder"))
import numpy as np
import pycolmap
import shapely
from PIL import Image
from scipy.ndimage import map_coordinates
from scipy.optimize import least_squares
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

from land import heights, world

home, model = pathlib.Path(sys.argv[1]), sys.argv[2]
r = pycolmap.Reconstruction(home / "sparse" / model)
gps = json.loads((home / "gps.json").read_text())
shots = sorted((i for i in r.images.values() if i.has_pose), key=lambda i: i.name)
C = np.array([i.projection_center() for i in shots])
G = np.array([gps[i.name] for i in shots])
ids = [k for k, p in r.points3D.items() if p.track.length() >= 4]
X = np.array([r.points3D[k].xyz for k in ids])
at = {k: j for j, k in enumerate(ids)}
votes = np.zeros((len(ids), 19))
size = next(iter(r.cameras.values()))
for i in shots:
    what = np.asarray(Image.open(home / "what" / f"{i.name[:-4]}.png"))
    for p in i.points2D:
        if p.has_point3D() and p.point3D_id in at:
            votes[
                at[p.point3D_id],
                what[min(719, int(p.xy[1] / size.height * 720)), min(959, int(p.xy[0] / size.width * 960))],
            ] += 1
kind = votes.argmax(1)

up = -np.mean([i.cam_from_world().rotation.matrix()[1] for i in shots], 0)
Q = Rotation.align_vectors([[0, 0, 1]], [up / np.linalg.norm(up)])[0].as_matrix()
c = C @ Q.T
a, b = c[:, :2] - c[:, :2].mean(0), G - G.mean(0)
ok = np.ones(len(a), bool)
for _ in range(5):
    U, D, V = np.linalg.svd((b[ok] - b[ok].mean(0)).T @ (a[ok] - a[ok].mean(0)))
    F = np.diag([1, np.sign(np.linalg.det(U @ V))])
    turn, s = U @ F @ V, (D * np.diag(F)).sum() / ((a[ok] - a[ok].mean(0)) ** 2).sum()
    off = b[ok].mean(0) - s * turn @ a[ok].mean(0)
    miss = np.linalg.norm(s * a @ turn.T + off - b, axis=1)
    ok = miss < max(2.5 * np.median(miss), 1)
print(
    "gps miss median",
    round(float(np.median(miss)), 2),
    "m, worst",
    round(float(miss.max()), 1),
    "m, kept",
    ok.sum(),
    "of",
    len(ok),
)
R = np.block([[turn, np.zeros((2, 1))], [np.zeros((1, 2)), np.ones((1, 1))]]) @ Q
t = np.r_[G.mean(0) + off - s * turn @ c[:, :2].mean(0), 0]


def ground(x, y):
    out = np.zeros(len(x))
    for a, b in {(int(p // 512), int(q // 512)) for p, q in zip(x, y)}:
        g = heights(a, b)[0]
        m = (x // 512 == a) & (y // 512 == b)
        out[m] = map_coordinates(g, [y[m] - b * 512 + 23.5, x[m] - a * 512 + 23.5], order=1, mode="nearest")
    return out


walk = s * C @ R.T + t
near = cKDTree(walk[:, :2])
P = s * X @ R.T + t
close = near.query(P[:, :2])[0] < 30
floor = np.isin(kind, (0, 1)) & (near.query(P[:, :2])[0] < 12)
t[2] = np.median(ground(P[floor, 0], P[floor, 1]) - P[floor, 2])
box = shapely.box(*walk[:, :2].min(0) - 60, *walk[:, :2].max(0) + 60)
rings = [np.asarray(q.exterior.coords) for e in world()[0] for q in getattr(e[1], "geoms", [e[1]]) if q.intersects(box)]
E = np.concatenate([np.stack([v[:-1], v[1:]], 1) for v in rings])
p = np.load(home / "lidar.npz")["p"]
p = p[p[:, 3] != 7]
high = p[p[:, 2] - ground(p[:, 0], p[:, 1]) > 2.5, :3]
tree = cKDTree(high)
wall = np.isin(kind, (2, 3)) & close
pivot = C.mean(0)


def move(k, x):
    M = Rotation.from_rotvec(k[:3]).as_matrix() @ R
    return s * math.exp(k[6]) * (x - pivot) @ M.T + s * R @ pivot + t + k[3:6]


def lines(x):
    v = E[:, 1] - E[:, 0]
    u = (((x[:, None] - E[:, 0]) * v).sum(2) / (v**2).sum(1)).clip(0, 1)
    return np.linalg.norm(x[:, None] - (E[:, 0] + u[..., None] * v), axis=2).min(1)


fl, wl = X[floor][:: max(1, floor.sum() // 3000)], X[wall][:: max(1, wall.sum() // 3000)]


def cost(k):
    f, w, c = move(k, fl), move(k, wl), move(k, C)
    return np.r_[
        (f[:, 2] - ground(f[:, 0], f[:, 1])) / 0.1 / len(fl) ** 0.5,
        lines(w[:, :2]) / 0.3 / len(wl) ** 0.5,
        tree.query(w)[0].clip(0, 3) / 0.5 / len(wl) ** 0.5,
        (c[:, :2] - G)[ok].ravel() / 4 / ok.sum() ** 0.5,
    ]


def tell(k, name):
    f, w = move(k, fl), move(k, wl)
    print(
        name,
        "ground miss",
        round(float(np.median(np.abs(f[:, 2] - ground(f[:, 0], f[:, 1])))), 3),
        "m, wall to outline",
        round(float(np.median(lines(w[:, :2]))), 2),
        "m, wall to lidar",
        round(float(np.median(tree.query(w)[0])), 2),
        "m",
        flush=True,
    )


tell(np.zeros(7), "before:")
best = None
for dx in (-3, 0, 3):
    for dy in (-3, 0, 3):
        k = np.array([0, 0, 0, dx, dy, 0, 0.0])
        for f in (0.08, 0.02):
            z = least_squares(
                cost,
                k,
                loss="soft_l1",
                f_scale=f,
                diff_step=1e-3,
                x_scale=[0.02, 0.02, 0.02, 1, 1, 0.3, 0.02],
                max_nfev=20,
            )
            k = z.x
        if best is None or z.cost < best.cost:
            best = z
k = best.x
tell(k, "after: ")
print(
    "moved",
    k[3:6].round(2).tolist(),
    "m, turned",
    round(math.degrees(np.linalg.norm(k[:3])), 2),
    "deg, scale",
    round(math.exp(k[6]), 4),
)
M = Rotation.from_rotvec(k[:3]).as_matrix() @ R
scale = s * math.exp(k[6])
shift = -scale * M @ pivot + s * R @ pivot + t + k[3:6]
mid = np.array([680, 570, 67.0])
r.transform(pycolmap.Sim3d(scale, pycolmap.Rotation3d(M), shift - mid))
out = home / "world"
out.mkdir(exist_ok=True)
r.write(out)
(home / "mid.json").write_text(json.dumps(mid.tolist()))
walk = np.array([i.projection_center() for i in shots]) + mid
print(
    "camera height over ground: median",
    round(float(np.median(walk[:, 2] - ground(walk[:, 0], walk[:, 1]))), 2),
    "m, spread",
    np.percentile(walk[:, 2] - ground(walk[:, 0], walk[:, 1]), [5, 95]).round(2).tolist(),
)
np.savez(
    home / "walk.npz",
    names=[i.name for i in shots],
    at=walk,
    look=np.array([i.cam_from_world().rotation.matrix()[2] for i in shots]),
)
