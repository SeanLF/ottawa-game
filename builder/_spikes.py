import base64
import json
import re
import sys

import numpy as np
import shapely
from scipy.ndimage import median_filter

import bridges
import tile
from home import HERE
from land import CELL, world

V = re.search(r"cache/(t\d+)_", open(tile.__file__).read())[1]
R = int(sys.argv[1]) if len(sys.argv) > 1 else 1100
rows = []
L = [l for l, t in world()[2] if t["highway"] in bridges.KINDS[:12]]
T = shapely.STRtree(L)
D = shapely.STRtree(bridges.cover()[1])
for f in HERE.glob(f"cache/{V}_*.json"):
    i, j = map(int, f.stem.split("_")[1:])
    if abs(i * CELL) > R or abs(j * CELL) > R:
        continue
    d = json.loads(f.read_text())
    g = np.frombuffer(base64.b64decode(d["ground"]), "<f4").reshape(d["n"], d["n"])
    top = g - median_filter(g, 9, mode="nearest")
    for v, u in zip(*np.nonzero(top > 1.2)):
        rows.append((float(top[v, u]), i * CELL + u * 2, j * CELL + v * 2, float(g[v, u])))
rows.sort(reverse=True)
P = shapely.points([r[1:3] for r in rows]) if rows else []
near = np.zeros(len(rows), bool)
near[np.unique(T.query(P, predicate="dwithin", distance=14)[0])] = True
rows = [r for r, k in zip(rows, near) if k]
seen = []
print(V, "ground points standing over 1.2 m above their surroundings beside a road:", len(rows))
for r in rows:
    if all(np.hypot(r[1] - a, r[2] - b) > 30 for a, b in seen):
        seen.append(r[1:3])
        a, b = bridges.sample([[r[1], r[2]]])
        print(
            "at",
            r[1],
            r[2],
            "up",
            round(r[0], 1),
            "drawn",
            round(r[3], 1),
            "dtm",
            a[0].round(1),
            "dsm",
            b[0].round(1),
            "bridge",
            round(
                float(shapely.distance(shapely.Point(r[1:3]), bridges.cover()[1][D.nearest(shapely.Point(r[1:3]))])), 0
            ),
        )
    if len(seen) > 13:
        break
print(len(seen), "places shown")
