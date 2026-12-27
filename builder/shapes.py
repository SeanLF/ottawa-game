import numpy as np
import shapely
from scipy.spatial import Delaunay


def fill(poly, edge=2.5, inner=4.0, keep=1.2, ring=0.0):
    pts = []
    for q in (
        getattr(poly.buffer(-ring, join_style="mitre"), "geoms", [poly.buffer(-ring, join_style="mitre")])
        if ring
        else []
    ):
        if q.geom_type == "Polygon" and q.area > 4:
            pts += [c for r in (q.exterior, *q.interiors) for c in list(shapely.segmentize(r, edge).coords)[:-1]]
    for r in (poly.exterior, *poly.interiors):
        pts += list(shapely.segmentize(r, edge).coords)[:-1]
    x1, y1, x2, y2 = poly.bounds
    g = np.stack(
        np.meshgrid(
            np.arange(np.floor(x1 / inner) * inner, x2 + inner, inner),
            np.arange(np.floor(y1 / inner) * inner, y2 + inner, inner),
        ),
        -1,
    ).reshape(-1, 2)
    small = poly.buffer(-keep)
    if not small.is_empty and len(g):
        g = g[shapely.contains_xy(small, g[:, 0], g[:, 1])]
        pts = np.vstack([np.array(pts), g])
    p = np.unique(np.round(np.array(pts), 2), axis=0)
    if len(p) < 3:
        return p, np.zeros((0, 3), int)
    try:
        t = Delaunay(p).simplices
    except Exception:
        return p, np.zeros((0, 3), int)
    c = p[t].mean(1)
    t = t[shapely.contains_xy(poly, c[:, 0], c[:, 1])]
    a = p[t]
    u, w = a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]
    turn = u[:, 0] * w[:, 1] - u[:, 1] * w[:, 0]
    t = t[np.abs(turn) > 1e-3]
    turn = turn[np.abs(turn) > 1e-3]
    t[turn < 0] = t[turn < 0][:, ::-1]
    return p, t
