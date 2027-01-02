import base64
import json
import re

import numpy as np
from scipy.ndimage import gaussian_filter1d

import bridges
import tile
from home import HERE
from land import CELL, world

V = re.search(r"cache/(t\d+)_", open(tile.__file__).read())[1]
T = {}


def grid(i, j):
    if (i, j) not in T:
        f = HERE / f"cache/{V}_{i}_{j}.json"
        if f.exists():
            d = json.loads(f.read_text())
            T[i, j] = np.frombuffer(base64.b64decode(d["ground"]), "<f4").reshape(d["n"], d["n"])
        else:
            T[i, j] = None
    return T[i, j]


def ground(p):
    out = np.full(len(p), np.nan)
    c = np.floor(p / CELL).astype(int)
    for q in np.unique(c, axis=0):
        g = grid(*map(int, q))
        if g is None:
            continue
        k = (c == q).all(1)
        w = (p[k] - q * CELL) / 2
        a = np.minimum(w.astype(int), g.shape[0] - 2)
        f = w - a
        b = a[:, 1], a[:, 0]
        out[k] = (g[b] * (1 - f[:, 0]) + g[b[0], b[1] + 1] * f[:, 0]) * (1 - f[:, 1]) + (
            g[b[0] + 1, b[1]] * (1 - f[:, 0]) + g[b[0] + 1, b[1] + 1] * f[:, 0]
        ) * f[:, 1]
    return out


rough, tilt, n = [], [], 0
for l, t in world()[2]:
    if (
        t["highway"] not in bridges.KINDS[:9]
        or t.get("bridge") not in (None, "no")
        or l.length < 20
        or abs(l.centroid.x) > 1000
        or abs(l.centroid.y) > 1000
    ):
        continue
    d = np.arange(1, l.length - 1, 1.0)
    p = np.array([l.interpolate(v).coords[0] for v in d])
    e = np.gradient(p, axis=0)
    e /= np.hypot(*e.T)[:, None] + 1e-9
    m = np.c_[-e[:, 1], e[:, 0]]
    z = ground(p)
    a, b = ground(p + m * 2.5), ground(p - m * 2.5)
    if np.isnan(z).any() or np.isnan(a).any() or np.isnan(b).any():
        continue
    pitch = np.degrees(np.arctan(np.gradient(z)))
    wob = pitch - gaussian_filter1d(pitch, 6)
    roll = np.degrees(np.arctan((a - b) / 5))
    rough += abs(wob).tolist()
    tilt += abs(roll).tolist()
    n += 1
rough, tilt = np.array(rough), np.array(tilt)
print(
    V,
    n,
    "roads",
    len(rough),
    "m. Pitch wobble over a car's length, degrees: median",
    np.median(rough).round(2),
    "95%",
    np.percentile(rough, 95).round(2),
    "99%",
    np.percentile(rough, 99).round(2),
    "share over 2:",
    (rough > 2).mean().round(3),
)
print(
    "side tilt: median",
    np.median(tilt).round(2),
    "95%",
    np.percentile(tilt, 95).round(2),
    "99%",
    np.percentile(tilt, 99).round(2),
    "share over 4:",
    (tilt > 4).mean().round(3),
)
