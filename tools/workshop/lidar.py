import json
import os
import pathlib
import re
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
from laspy import CopcReader
from laspy.copc import Bounds
from pyproj import Transformer

U = "https://canelevation-lidar-point-clouds.s3.ca-central-1.amazonaws.com/"
t = time.time()
pos = json.load(open(WORKSHOP / "summer/pos.json"))
X, Y = Transformer.from_crs(4326, 2959, always_xy=True).transform([p[2] for p in pos], [p[1] for p in pos])
x, y = float(np.mean(X)), float(np.mean(Y))
la = int(round(np.mean([0])))
mt = Transformer.from_crs(4326, 2951, always_xy=True).transform(
    np.mean([p[2] for p in pos]), np.mean([p[1] for p in pos])
)
keys = []
tok = ""
for year in ("2020", "2019"):
    after = ""
    while True:
        k = re.findall(
            r"<Key>([^<]*laz)",
            urllib.request.urlopen(
                U
                + f"?list-type=2&prefix=pointclouds_nuagespoints/VILLE_OTTAWA/Ottawa_Gatineau_{year}/&max-keys=1000&start-after={after}",
                timeout=30,
            )
            .read()
            .decode(),
        )
        keys += k
        if len(k) < 1000:
            break
        after = k[-1]
a, b = int(mt[0] // 1000), int(mt[1] // 1000)
near = [k for k in keys if any(k.endswith(f"/{a + i}{b + j:04d}.copc.laz") for i in (-1, 0, 1) for j in (-1, 0, 1))]
print(len(keys), "tiles, asking", len(near), (a, b))


def ask(k):
    with CopcReader.open(U + k) as r:
        lo, hi = r.header.mins, r.header.maxs
        if hi[0] < x - 140 or lo[0] > x + 140 or hi[1] < y - 140 or lo[1] > y + 140:
            return None
        p = r.query(Bounds(mins=np.array([x - 140, y - 140]), maxs=np.array([x + 140, y + 140])))
        return k, np.c_[np.asarray(p.x), np.asarray(p.y), np.asarray(p.z), np.asarray(p.classification)]


with ThreadPoolExecutor(6) as e:
    got = [g for g in e.map(ask, near) if g]
for k, p in got:
    print(k.rsplit("Gatineau_", 1)[1], len(p), "points", dict(zip(*np.unique(p[:, 3].astype(int), return_counts=True))))
if got:
    best = max(got, key=lambda g: ("_2020" in g[0], len(g[1])))[0].split("Gatineau_")[1][:4]
    A = np.concatenate([p for k, p in got if f"Gatineau_{best}" in k])
    np.savez_compressed(WORKSHOP / "lidar/block.npz", p=A, ride=np.c_[X, Y], mid=[x, y])
    print(
        "kept",
        best,
        A.shape,
        "ground",
        round(float(np.median(A[A[:, 3] == 2][:, 2])), 1),
        "top",
        round(float(A[:, 2].max()), 1),
    )
print(round(time.time() - t, 1), "s")
