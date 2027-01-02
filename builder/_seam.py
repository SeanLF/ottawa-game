import base64
import json

import numpy as np

import bridges
from home import HERE
from land import CELL, world

B, G, T = bridges.cover()
L, Lt = world()[2:4]
tiles = {}


def ground(x, y):
    i, j = int(x // CELL), int(y // CELL)
    if (i, j) not in tiles:
        f = HERE / f"cache/t21_{i}_{j}.json"
        tiles[i, j] = (
            (lambda d: np.frombuffer(base64.b64decode(d["ground"]), "<f4").reshape(d["n"], d["n"]))(
                json.loads(f.read_text())
            )
            if f.exists()
            else None
        )
    g = tiles[i, j]
    return None if g is None else float(g[int(round((y - j * CELL) / 2)), int(round((x - i * CELL) / 2))])


bad = 0
n = 0
for k, q in enumerate(G):
    for i in Lt.query(q.buffer(2), predicate="intersects"):
        l, t = L[i]
        if (
            t.get("bridge") not in (None, "no")
            or t.get("tunnel") not in (None, "no")
            or bridges.KINDS.index(t["highway"]) >= bridges.CARS
            if t["highway"] in bridges.KINDS
            else True
        ):
            continue
        if l.intersection(q).length > 5:
            continue
        for s in getattr(l.difference(q), "geoms", [l.difference(q)]):
            if s.is_empty or s.length < 4 or s.distance(q) > 1:
                continue
            e = s if s.interpolate(0).distance(q) < 1 else s.reverse()
            p = [e.interpolate(d) for d in (1.5, 4, 8, 12, 16, 24)]
            h = [ground(a.x, a.y) for a in p]
            if None in h:
                continue
            d = bridges.top(*q.representative_point().coords[0])
            z = np.array([v for v in B[k]["rings"][0]])
            top = float(z[np.argmin(np.hypot(z[:, 0] - p[0].x, z[:, 1] - p[0].y)), 2])
            n += 1
            step = h[0] - top
            steep = float(np.max(np.abs(np.diff(h)) / np.diff([1.5, 4, 8, 12, 16, 24])))
            if abs(step) > 0.5 or steep > 0.15:
                bad += 1
                print(
                    B[k]["name"][:18],
                    t.get("name", "")[:16],
                    np.round([p[0].x, p[0].y]),
                    "deck",
                    round(top, 1),
                    "ground",
                    np.round(h, 1).tolist(),
                )
print(n, "road ends,", bad, "bad")
