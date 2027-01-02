import base64
import json
import pathlib
import sys

import numpy as np

from home import ROOT

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from land import CHUNK, PAD, heights

bad = []
n = 0
for i in range(-3, 4):
    for j in range(-3, 6):
        try:
            d = json.load(open(ROOT / f"grow/cache/t19_{i}_{j}.json"))
        except FileNotFoundError:
            continue
        w = np.frombuffer(base64.b64decode(d["walls"]), "<f4").reshape(-1, 8).copy()
        f = np.frombuffer(base64.b64decode(d["feet"]), "<f4").reshape(-1, 2)
        w[:, 6] += np.where(w[:, 4] == 0, f[:, 0], 0)
        for r in w[w[:, 4] == 0]:
            dx, dy = r[2] - r[0], r[3] - r[1]
            l = np.hypot(dx, dy)
            if l < 3:
                continue
            q = []
            for t in (0.0, 0.5, 1.0):
                x, y = r[0] + dx * t + dy / l * 2.5, r[1] + dy * t - dx / l * 2.5
                a, b = int(x // CHUNK), int(y // CHUNK)
                g = heights(a, b)[0]
                q.append(float(g[int(y - b * CHUNK) + PAD, int(x - a * CHUNK) + PAD]))
            n += 1
            bad.append((max(q) - r[6], min(q) - r[6], max(q) - min(q), l, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2))
b = np.array(bad)
print(
    n,
    "ground walls; buried >0.5 m:",
    (b[:, 0] > 0.5).sum(),
    ">1 m:",
    (b[:, 0] > 1).sum(),
    ">2 m:",
    (b[:, 0] > 2).sum(),
    "| floating >0.5 m:",
    (b[:, 1] < -0.5).sum(),
    "| slope inside one wall >1 m:",
    (b[:, 2] > 1).sum(),
)
for r in b[np.argsort(-b[:, 0])][:8]:
    print(np.round(r, 1).tolist())
