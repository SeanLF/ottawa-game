import numpy as np
import shapely

import bridges
from land import world

B, G, T = bridges.cover()
for k, b in enumerate(B):
    if "Plaza" in b["name"] or "Rideau" in b["name"] or "Wellington" in b["name"]:
        print(k, b["name"], np.round(G[k].bounds), round(G[k].area), "dry", b["dry"], len(b["roads"]))
P, TT, L, Lt, W, Wt = world()
near = [k for k in range(len(B)) if not B[k]["dry"]]
tot = 0
for k in near:
    q = G[k]
    for i in Lt.query(q.buffer(2), predicate="intersects"):
        l, t = L[i]
        if (
            t.get("bridge") not in (None, "no")
            or t.get("tunnel") not in (None, "no")
            or t["highway"] not in bridges.KINDS
        ):
            continue
        out = l.difference(q)
        for s in getattr(out, "geoms", [out]):
            if s.length < 3 or s.distance(q) > 1:
                continue
            pts = np.array(
                [s.interpolate(d).coords[0] for d in np.arange(0, min(s.length, 40), 2.0)]
                if s.interpolate(0).distance(q) < 1
                else [s.interpolate(s.length - d).coords[0] for d in np.arange(0, min(s.length, 40), 2.0)]
            )
            g, z = bridges.sample(pts)
            d0 = bridges.top(*q.exterior.interpolate(q.exterior.project(shapely.Point(pts[0]))).coords[0])
            if len(pts) > 2 and (z - g)[1] > 0.8:
                tot += 1
                print(
                    k,
                    b["name"] if 0 else B[k]["name"][:18],
                    t["highway"],
                    t.get("name", "")[:16],
                    np.round(pts[0]),
                    "deck",
                    d0 and round(d0[0], 1),
                    "dsm-dtm",
                    np.round((z - g)[:12], 1).tolist(),
                    "dtm",
                    np.round(g[:3], 1).tolist(),
                )
print(tot)
