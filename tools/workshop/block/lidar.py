import os
import pathlib
import re
import sys
import urllib.request

import numpy as np
from laspy import CopcReader
from laspy.copc import Bounds
from pyproj import Transformer

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
home, west, south, east, north = pathlib.Path(sys.argv[1]), *map(float, sys.argv[2:6])
store = "https://canelevation-lidar-point-clouds.s3.ca-central-1.amazonaws.com/"
mx, my = np.load(WORKSHOP / "lidar/block.npz")["mid"]
back = Transformer.from_crs(2959, 2951, always_xy=True).transform(mx + (west + east) / 2, my + (south + north) / 2)
a, b = int(back[0] // 1000), int(back[1] // 1000)
best = None
for year in ("2020", "2019"):
    keys, after = [], ""
    while True:
        ask = urllib.request.Request(
            f"{store}?list-type=2&prefix=pointclouds_nuagespoints/VILLE_OTTAWA/Ottawa_Gatineau_{year}/&max-keys=1000&start-after={after}",
            headers={"User-Agent": "map-sketch/1.0"},
        )
        k = re.findall(r"<Key>([^<]*laz)", urllib.request.urlopen(ask, timeout=30).read().decode())
        keys += k
        if len(k) < 1000:
            break
        after = k[-1]
    got = []
    for k in keys:
        if not any(k.endswith(f"/{a + i}{b + j:04d}.copc.laz") for i in (-1, 0, 1) for j in (-1, 0, 1)):
            continue
        with CopcReader.open(store + k) as r:
            lo, hi = r.header.mins, r.header.maxs
            if hi[0] < mx + west or lo[0] > mx + east or hi[1] < my + south or lo[1] > my + north:
                continue
            p = r.query(Bounds(mins=np.array([mx + west, my + south]), maxs=np.array([mx + east, my + north])))
            got.append(np.c_[np.asarray(p.x) - mx, np.asarray(p.y) - my, np.asarray(p.z), np.asarray(p.classification)])
    p = np.concatenate(got) if got else np.zeros((0, 4))
    print(
        year,
        len(keys),
        "tiles,",
        len(p),
        "points",
        dict(zip(*np.unique(p[:, 3].astype(int), return_counts=True))),
        flush=True,
    )
    if best is None or len(p) > len(best[1]) * 1.2:
        best = year, p
np.savez_compressed(home / "lidar.npz", p=best[1], year=best[0])
print("kept", best[0], best[1].shape)
