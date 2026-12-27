import pathlib
import shutil
import sys

import numpy as np
import pycolmap
from PIL import Image

t = sys.argv[1]
d = pathlib.Path(t)
src = d / "flat3"
out = d / "dense3"
r = pycolmap.Reconstruction(src / "sparse/0")
cam = list(r.cameras.values())[0]
f, cx, cy = cam.focal_length_x, cam.principal_point_x, cam.principal_point_y
rng = np.random.default_rng(1)
mask = np.array(Image.open(next((src / "masks").glob("*.png")))) > 0
X, C = [], []
bad = []
im = sorted((i for i in r.images.values() if i.has_pose), key=lambda i: i.name)
each = int(420000 / len(im))
for i in im:
    pic = Image.open(src / "images" / i.name).convert("RGB")
    a = np.array(pic)
    h, w = a.shape[:2]
    disp = np.load(src / "depth" / (i.name[:-4] + ".npy"))
    T = i.cam_from_world()
    W = T.rotation.matrix()
    tr = T.translation
    uv, z = [], []
    for p in i.points2D:
        if p.has_point3D():
            q = r.points3D[p.point3D_id]
            if q.track.length() >= 3:
                c = W @ q.xyz + tr
                if c[2] > 0:
                    uv.append(p.xy)
                    z.append(c[2])
    uv = np.array(uv).astype(int)
    z = np.array(z)
    if len(z) < 30:
        bad.append(i.name)
        continue
    s = disp[uv[:, 1].clip(0, h - 1), uv[:, 0].clip(0, w - 1)]
    y = 1 / z
    keep = np.ones(len(z), bool)
    for _ in range(8):
        A = np.c_[s[keep], np.ones(keep.sum())]
        k = np.linalg.lstsq(A, y[keep], rcond=None)[0]
        e = np.abs(s * k[0] + k[1] - y)
        keep = e <= max(np.quantile(e, 0.75), 1e-6)
    inv = disp * k[0] + k[1]
    near = 1 / np.quantile(z, 0.98) / 2.5
    far = np.median(z) * 25
    g = np.hypot(*np.gradient(inv))
    ok = mask & (g < 0.12 * np.abs(inv)) & (k[0] > 0)
    v, u = np.where(ok)
    n = rng.choice(len(u), min(each, len(u)), False)
    u, v = u[n], v[n]
    Z = np.where(inv[v, u] > near, 1 / np.maximum(inv[v, u], 1e-6), far)
    K = np.c_[(u + 0.5 - cx) / f * Z, (v + 0.5 - cy) / f * Z, Z]
    X.append((K - tr) @ W)
    C.append(a[v, u])
X = np.concatenate(X)
C = np.concatenate(C)
if out.exists():
    shutil.rmtree(out)
(out / "sparse/0").mkdir(parents=True)
(out / "images").symlink_to((src / "images").resolve())
(out / "masks").symlink_to((src / "masks").resolve())
for p in list(r.points3D):
    r.delete_point3D(p)
for x, c in zip(X, C):
    r.add_point3D(x, pycolmap.Track(), c.astype(np.uint8))
r.write(out / "sparse/0")
print(t, len(im), "pictures", len(X), "points, no fit:", bad)
