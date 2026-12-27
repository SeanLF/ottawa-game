import base64
import io
import json
import math
import os
import pathlib
import sys
import time

import numpy as np
import pycolmap
from PIL import Image, ImageFilter

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
t, flat = sys.argv[1:3]
t0 = time.time()
d = pathlib.Path(t)
src = d / flat
r = pycolmap.Reconstruction(src / "sparse/0")
pos = {p[0]: p for p in json.load(open(d / "pos.json"))}
cam = list(r.cameras.values())[0]
f, cx, cy, w, h = cam.focal_length_x, cam.principal_point_x, cam.principal_point_y, cam.width, cam.height
im = sorted((i for i in r.images.values() if i.has_pose), key=lambda i: i.name)
C = np.array([i.projection_center() for i in im])
R = np.array([i.cam_from_world().rotation.matrix() for i in im])
up = -R[:, 1].mean(0)
up /= np.linalg.norm(up)
la = np.array([pos[i.name][1] for i in im])
lo = np.array([pos[i.name][2] for i in im])
G = np.c_[lo * 111200 * math.cos(math.radians(la.mean())), la * 111200]
s = float(np.median(np.linalg.norm(np.diff(G, axis=0), axis=1)) / np.median(np.linalg.norm(np.diff(C, axis=0), axis=1)))
v = np.cross(up, [0, 1, 0])
c = up[1]
V = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
Q = np.eye(3) + V + V @ V / (1 + c)
P = (Q @ C.T).T * s
P -= P.mean(0)
gw = 512
gh = int(gw * h / w)
out = []
miss = []
for n, i in enumerate(im):
    disp = np.load(src / "depth" / (i.name[:-4] + ".npy"))
    W = R[n]
    tr = i.cam_from_world().translation
    uv, z = [], []
    for p in i.points2D:
        if p.has_point3D():
            q = r.points3D[p.point3D_id]
            k = W @ q.xyz + tr
            if q.track.length() >= 3 and k[2] > 0:
                uv.append(p.xy)
                z.append(k[2] * s)
    uv = np.array(uv).astype(int)
    y = 1 / np.array(z)
    x = disp[uv[:, 1].clip(0, h - 1), uv[:, 0].clip(0, w - 1)]
    keep = np.ones(len(y), bool)
    for _ in range(8):
        k = np.linalg.lstsq(np.c_[x[keep], np.ones(keep.sum())], y[keep], rcond=None)[0]
        e = np.abs(x * k[0] + k[1] - y)
        keep = e <= np.quantile(e, 0.75)
    miss.append(float(np.median(np.abs(1 / np.maximum(x * k[0] + k[1], 1e-4) * y - 1))))
    inv = np.asarray(Image.fromarray((disp * k[0] + k[1]).astype(np.float32)).resize((gw, gh), Image.BILINEAR)).clip(
        1 / 400, 1
    )
    e = (inv * 65535).astype(np.uint16)
    K = np.asarray(Image.open(src / "what" / (i.name[:-4] + ".png")))
    go = np.isin(K, [11, 12, 13, 14, 15, 16, 17, 18])
    sky = K == 10
    big = lambda m, n: (
        np.asarray(
            Image.fromarray(m.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(n)).resize((gw, gh), Image.NEAREST)
        )
        > 0
    )
    keep3 = np.where(big(sky, 3), 0, np.where(big(go, 9), 128, 255)).astype(np.uint16)
    b = io.BytesIO()
    Image.fromarray(np.dstack([e >> 8, e & 255, keep3]).astype(np.uint8)).save(b, "PNG")
    M = Q @ W.T
    out.append(
        {
            "p": P[n].round(4).tolist(),
            "r": M.T.round(6).ravel().tolist(),
            "z": "data:image/png;base64," + base64.b64encode(b.getvalue()).decode(),
            "c": "data:image/jpeg;base64," + base64.b64encode((src / "images" / i.name).read_bytes()).decode(),
        }
    )
json.dump(
    {"f": f, "cx": cx, "cy": cy, "w": w, "h": h, "gw": gw, "gh": gh, "shots": out},
    open(WORKSHOP / f"grow/page/{t}-relief.json", "w"),
)
print(
    t,
    len(out),
    "photos, metres per unit",
    round(s, 2),
    "typical depth miss",
    round(100 * float(np.median(miss)), 1),
    "%",
    round(time.time() - t0, 1),
    "s",
)
