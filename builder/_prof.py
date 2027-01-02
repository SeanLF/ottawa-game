import sys

import numpy as np
import shapely

import bridges
from land import CHUNK, PAD, heights

B, G, T = bridges.cover()
print(B[0].keys())
line = shapely.LineString([(float(a), float(b)) for a, b in (p.split(",") for p in sys.argv[1:])])
last = None
for d in np.arange(0, line.length, 4):
    p = line.interpolate(d)
    a, b = int(p.x // CHUNK), int(p.y // CHUNK)
    g, s = heights(a, b)
    r, c = int(p.y - b * CHUNK) + PAD, int(p.x - a * CHUNK) + PAD
    on = [k for k in T.query(p, predicate="intersects")]
    print(int(d), round(p.x), round(p.y), "dtm", round(float(g[r, c]), 1), "dsm", round(float(s[r, c]), 1), "deck", on)
