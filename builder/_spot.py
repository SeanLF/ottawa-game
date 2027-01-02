import base64
import json
import re
import sys

import numpy as np

import bridges
import tile
from home import HERE
from land import CELL

V = re.search(r"cache/(t\d+)_", open(tile.__file__).read())[1]
x, y = map(float, sys.argv[1:3])
i, j = int(x // CELL), int(y // CELL)
d = json.loads((HERE / f"cache/{V}_{i}_{j}.json").read_text())
n = d["n"]
g = np.frombuffer(base64.b64decode(d["ground"]), "<f4").reshape(n, n)
u = int((x - i * CELL) / 2)
v = int((y - j * CELL) / 2)
print("drawn")
print(np.round(g[max(0, v - 6) : v + 7, max(0, u - 6) : u + 7], 1)[::-1])
print("levels", bool(d.get("levels")))
if d.get("levels"):
    L = np.frombuffer(base64.b64decode(d["levels"]), "<f4").reshape(n, n)
    print(np.round(L[max(0, v - 6) : v + 7, max(0, u - 6) : u + 7], 1)[::-1])
q = np.array([[x + a * 4, y + b * 4] for b in range(3, -4, -1) for a in range(-3, 4)])
a, b = bridges.sample(q)
print("dtm")
print(a.reshape(7, 7).round(1))
print("dsm")
print(b.reshape(7, 7).round(1))
