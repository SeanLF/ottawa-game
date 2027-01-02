import sys

import numpy as np

import tile
from land import CHUNK, PAD, heights

P, T, *_ = tile.world()
X, Y = float(sys.argv[1]), float(sys.argv[2])
import shapely

for k in T.query(shapely.box(X - 45, Y - 45, X + 45, Y + 45), predicate="intersects"):
    o, p, t = P[k]
    c = p.centroid
    a, b = int(c.x // CHUNK), int(c.y // CHUNK)
    g, s = heights(a, b)
    m = tile.raster([p], a * CHUNK - PAD, b * CHUNK - PAD, g.shape[0], 1)
    H = (s - g)[m]
    print(
        o,
        round(c.x),
        round(c.y),
        "area",
        round(p.area),
        "height over ground 10/50/90%",
        np.round(np.percentile(H, [10, 50, 90]), 1) if m.any() else "outside",
        "ground",
        np.round([g[m].min(), g[m].max()], 1) if m.any() else "",
        {k: v for k, v in t.items() if k in ("building", "building:levels", "height", "name", "demolished")},
    )
