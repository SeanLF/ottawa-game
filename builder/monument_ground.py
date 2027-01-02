"""The planted slopes and the sunken floor of the National Holocaust Monument, from the laser scan: triangles over the map, heights over 60 m. usage: monument_ground.py out.json"""

import json
import sys

import numpy as np
import shapely
from scipy.ndimage import gaussian_filter, map_coordinates, minimum_filter

import landmarks as L

OUT = [
    (-1338.1, -369.8),
    (-1361.5, -406.8),
    (-1368, -414.6),
    (-1374.9, -421.8),
    (-1382.2, -428.6),
    (-1389.9, -435),
    (-1401.8, -443.6),
    (-1405.3, -440.4),
    (-1427.3, -386.8),
    (-1336.8, -357.8),
]
COURT = [
    (-1397.2, -397.5),
    (-1399.8, -406.2),
    (-1396.4, -409.6),
    (-1402.8, -427.9),
    (-1382.4, -414.4),
    (-1377.4, -416.7),
    (-1368.8, -403.3),
    (-1364.1, -395.8),
    (-1353.1, -378.6),
    (-1349.3, -372),
    (-1381.2, -387.5),
    (-1376.4, -391.5),
    (-1393.6, -399.7),
]
WAYS = [
    [(-1425.3, -388.3), (-1422.9, -394.6), (-1400.3, -398.5), (-1404.1, -403.4), (-1388, -410.2)],
    [(-1357.5, -377.6), (-1347.5, -371.8)],
]
X0, X1, Y0, Y1 = -1430, -1330, -446, -354


def main():
    xs, ys = np.arange(X0, X1 + 0.5), np.arange(Y0, Y1 + 0.5)
    X, Y = np.meshgrid(xs, ys)
    top = (L.scan(X.ravel(), Y.ravel()) - 60).reshape(X.shape)
    low = (L.scan(X.ravel(), Y.ravel(), 0) - 60).reshape(X.shape)
    soft = gaussian_filter(minimum_filter(top, size=3), 1.0)
    at = lambda g, p: map_coordinates(g, [p[:, 1] - Y0, p[:, 0] - X0], order=1, mode="nearest")
    court = shapely.Polygon(COURT)
    bank = (
        shapely.Polygon(OUT)
        .difference(court)
        .difference(shapely.union_all([shapely.LineString(w).buffer(1.3) for w in WAYS]))
    )
    out = {}
    for name, area, g, lift, step in [
        ("bank", bank, soft, -0.08, 2.5),
        ("floor", court.union(shapely.LineString(WAYS[0]).buffer(1.3)), low, 0.07, 4),
    ]:
        v, t = {}, []
        for x in np.arange(X0, X1, step):
            for y in np.arange(Y0, Y1, step):
                cell = shapely.box(x, y, x + step, y + step).intersection(area)
                if cell.is_empty:
                    continue
                for tri in (
                    shapely.constrained_delaunay_triangles(cell).geoms
                    if cell.geom_type in ("Polygon", "MultiPolygon")
                    else []
                ):
                    p = np.array(tri.exterior.coords)[:3]
                    h = at(g, p) + lift
                    if name == "bank" and (h - at(low, p)).max() < 0.04:
                        continue
                    u, w = p[1] - p[0], p[2] - p[0]
                    if u[0] * w[1] < u[1] * w[0]:
                        p, h = p[::-1], h[::-1]
                    t.append(
                        [
                            v.setdefault((round(a, 2), round(b, 2), round(float(z), 2)), len(v))
                            for (a, b), z in zip(p.tolist(), h)
                        ]
                    )
        out[name] = {"v": [c for q in v for c in q], "t": [k for q in t for k in q]}
        print(name, len(v), len(t))
    json.dump(out, open(sys.argv[1], "w"), separators=(",", ":"))


if __name__ == "__main__":
    main()
