import json
import os
import pathlib
import sys

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")

import numpy as np
import pycolmap
from pyproj import Transformer

d = pathlib.Path(sys.argv[1])
r = pycolmap.Reconstruction(d / sys.argv[2])
pos = {p[0]: p for p in json.load(open(d / "pos.json"))}
c = list(r.cameras.values())[0]
im = sorted((i for i in r.images.values() if i.has_pose), key=lambda i: i.name)
C = np.array([i.projection_center() for i in im])
W = np.array([i.cam_from_world().rotation.matrix() for i in im])
G = np.c_[
    Transformer.from_crs(4326, 2959, always_xy=True).transform(
        [pos[i.name][2] for i in im], [pos[i.name][1] for i in im]
    )
]
mid = np.load(WORKSHOP / "lidar/block.npz")["mid"]
G = G - mid
ids = list(r.points3D)
X = np.array([r.points3D[k].xyz for k in ids])
n = np.array([r.points3D[k].track.length() for k in ids])
where = {k: j for j, k in enumerate(ids)}
see = [(a, where[p.point3D_id], *p.xy) for a, i in enumerate(im) for p in i.points2D if p.has_point3D()]
np.savez(
    d / "rig.npz",
    names=[i.name for i in im],
    C=C,
    W=W,
    G=G,
    X=X,
    n=n,
    see=np.array(see),
    lens=c.params,
    size=[c.width, c.height],
)
print(len(im), "photos", len(X), "points", c.params.round(3).tolist())
