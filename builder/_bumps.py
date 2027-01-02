import base64
import json
import re

import numpy as np
from scipy.ndimage import gaussian_filter1d, map_coordinates

import bridges
import tile
from home import HERE
from land import CELL, world

V = re.search(r"cache/(t\d+)_", open(tile.__file__).read())[1]
tiles = {}


def grid(i, j):
    if (i, j) not in tiles:
        f = HERE / f"cache/{V}_{i}_{j}.json"
        if f.exists():
            d = json.loads(f.read_text())
            tiles[i, j] = np.frombuffer(base64.b64decode(d["ground"]), "<f4").reshape(d["n"], d["n"])
        else:
            tiles[i, j] = None
    return tiles[i, j]


def ground(p):
    out = np.full(len(p), np.nan)
    c = np.floor(p / CELL).astype(int)
    for q in np.unique(c, axis=0):
        g = grid(*map(int, q))
        if g is None:
            continue
        k = (c == q).all(1)
        out[k] = map_coordinates(g, ((p[k] - q * CELL) / 2)[:, ::-1].T, order=1, mode="nearest")
    return out


rows = []
for l, t in world()[2]:
    if (
        t["highway"] not in bridges.KINDS[:9]
        or t.get("bridge") not in (None, "no")
        or t.get("tunnel") not in (None, "no")
        or l.length < 12
    ):
        continue
    if abs(l.centroid.x) > 1100 or abs(l.centroid.y) > 1100:
        continue
    d = np.arange(0, l.length, 1.0)
    p = np.array([l.interpolate(v).coords[0] for v in d])
    z = ground(p)
    if np.isnan(z).any():
        continue
    r = z - gaussian_filter1d(z, 8, mode="nearest")
    g, s = bridges.sample(p)
    k = int(np.argmax(abs(r)))
    slope = np.abs(np.diff(z)).max()
    rows.append((abs(r[k]), slope, t.get("name", "-"), *np.round(p[k]), z[k], g[k], s[k], l.length))
rows.sort(reverse=True)
print(V, len(rows), "roads; bump >0.3 m:", sum(r[0] > 0.3 for r in rows), ">0.6:", sum(r[0] > 0.6 for r in rows))
seen = []
for r in rows:
    if all(np.hypot(r[3] - a, r[4] - b) > 40 for a, b in seen):
        seen.append((r[3], r[4]))
        print(
            r[2][:26],
            "at",
            int(r[3]),
            int(r[4]),
            "bump",
            round(float(r[0]), 2),
            "step per m",
            round(float(r[1]), 2),
            "drawn",
            round(float(r[5]), 1),
            "dtm",
            round(float(r[6]), 1),
            "dsm",
            round(float(r[7]), 1),
        )
    if len(seen) > 24:
        break
