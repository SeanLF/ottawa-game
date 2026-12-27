import base64
import json
import math
import os
import pathlib
import sys

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")

import numpy as np
import pycolmap

t = sys.argv[1]
d = pathlib.Path(t)
r = pycolmap.Reconstruction(d / "flat2/sparse/0")
pos = {p[0]: p for p in json.load(open(d / "pos.json"))}
im = sorted((i for i in r.images.values()), key=lambda i: i.name)
C = np.array([i.projection_center() for i in im])
R = np.array([i.cam_from_world().rotation.matrix() for i in im])
up = -R[:, 1].mean(0)
up /= np.linalg.norm(up)
fw = R[:, 2]
la = np.array([pos[i.name][1] for i in im])
lo = np.array([pos[i.name][2] for i in im])
j = np.ones(len(la), bool)
G = np.c_[(lo - lo.mean()) * 111200 * math.cos(math.radians(la.mean())), (la - la.mean()) * 111200]
F = C - np.outer(C @ up, up)
s = np.sqrt(((G - G.mean(0)) ** 2).sum() / ((F - F.mean(0)) ** 2).sum())
y = np.array([0, 1, 0.0])
v = np.cross(up, y)
c = float(up @ y)
q = np.r_[v, 1 + c]
q /= np.linalg.norm(q)


def rot(p):
    x = q[:3]
    return p + 2 * np.cross(x, np.cross(x, p) + q[3] * p)


P = np.array([rot(p) * s for p in C])
D = np.array([rot(p) for p in fw])
o = P.mean(0)
P -= o
cam = list(r.cameras.values())[0]
fov = 2 * math.degrees(math.atan(cam.height / 2 / cam.focal_length_y))
print(
    t,
    "metres per unit",
    round(float(s), 3),
    "ride",
    round(float(np.linalg.norm(np.diff(P, axis=0), axis=1).sum()), 1),
    "m, height spread",
    P[:, 1].min().round(2),
    P[:, 1].max().round(2),
    "fov",
    round(fov, 1),
)
json.dump(
    {
        "q": q.tolist(),
        "s": float(s),
        "o": o.tolist(),
        "p": P.round(4).tolist(),
        "d": D.round(4).tolist(),
        "fov": fov,
        "photos": [
            "data:image/jpeg;base64," + base64.b64encode((d / "flat2/images" / i.name).read_bytes()).decode()
            for i in im
        ],
    },
    open(WORKSHOP / f"grow/page/{t}.json", "w"),
)
