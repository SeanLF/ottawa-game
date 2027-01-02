import base64
import json
import re
import sys

import numpy as np
import shapely
from PIL import Image, ImageDraw

import bridges
import tile
from home import HERE
from land import CELL, world

V = re.search(r"cache/(t\d+)_", open(tile.__file__).read())[1]
x0, y0, x1, y1 = map(int, sys.argv[1:5])
S = 8
xs = np.arange(x0, x1, 0.5)
ys = np.arange(y0, y1, 0.5)
X, Y = np.meshgrid(xs, ys)
p = np.c_[X.ravel(), Y.ravel()]
g, s = bridges.sample(p)
T = {}


def grid(i, j):
    if (i, j) not in T:
        d = json.loads((HERE / f"cache/{V}_{i}_{j}.json").read_text())
        T[i, j] = np.frombuffer(base64.b64decode(d["ground"]), "<f4").reshape(d["n"], d["n"]), d
    return T[i, j]


z = np.zeros(len(p))
for k, (a, b) in enumerate(p):
    i, j = int(a // CELL), int(b // CELL)
    G = grid(i, j)[0]
    u, v = (a - i * CELL) / 2, (b - j * CELL) / 2
    m, n = int(u), int(v)
    q, r = u - m, v - n
    z[k] = (G[n, m] * (1 - q) + G[n, m + 1] * q) * (1 - r) + (G[n + 1, m] * (1 - q) + G[n + 1, m + 1] * q) * r


def show(a):
    a = a.reshape(X.shape)[::-1]
    lo, hi = 52, 76
    c = np.clip((a - lo) / (hi - lo), 0, 1)
    line = (np.floor(a) != np.floor(np.roll(a, 1, 0))) | (np.floor(a) != np.floor(np.roll(a, 1, 1)))
    im = np.stack([c * 255, 120 + 60 * np.sin(c * 20), 255 - c * 255], -1)
    im[line] *= 0.45
    return Image.fromarray(im.astype("u1")).resize((len(xs) * 4, len(ys) * 4), 0)


W = world()
out = []
for a in (g, z):
    im = show(a)
    d = ImageDraw.Draw(im)
    f = lambda c: [((q[0] - x0) * S, (y1 - q[1]) * S) for q in c]
    for b in bridges.served()["decks"]:
        for r in b["rings"]:
            d.line(f(r), fill=(255, 255, 255), width=2)
    for w in W[4]:
        d.line(f(w.exterior.coords), fill=(0, 255, 255), width=2)
    for l, t in W[2]:
        if l.intersects(shapely.box(x0, y0, x1, y1)):
            d.line(f(l.coords), fill=(255, 220, 0) if t.get("bridge") in (None, "no") else (255, 80, 80), width=1)
    out.append(im)
w, h = out[0].size
im = Image.new("RGB", (w * 2 + 8, h))
im.paste(out[0], (0, 0))
im.paste(out[1], (w + 8, 0))
im.save(HERE.parent / "bank/under.png")
print(im.size)
