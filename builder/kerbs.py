import numpy as np
import shapely

import roads
import things
from land import world

SOFT = {"footway", "path", "cycleway", "steps", "pedestrian", "corridor", "elevator"}
USUAL = {"motorway": 3, "trunk": 3, "primary": 3, "secondary": 3, "tertiary": 2, "service": 1.4}


def half(t):
    try:
        n = float(str(t.get("lanes", "")).split(";")[0])
    except ValueError:
        n = USUAL.get(t["highway"].replace("_link", ""), 2.2)
    return round(min(14, n * 3.2 / 2 + (0 if t["highway"] == "service" else 1.3)) * 2) / 2


def cars(area, service=True):
    P, T, L, Lt, W, Wt = world()
    return [
        (L[k][0], half(L[k][1]), L[k][1])
        for k in Lt.query(area, predicate="intersects")
        if L[k][1]["highway"] not in SOFT and (service or L[k][1]["highway"] != "service")
    ]


def union(shapes):
    return shapely.union_all(shapes) if len(shapes) else shapely.Point(1e7, 1e7).buffer(0.1)


def road(area, service=True, bridges=False):
    decks = (
        [
            l.buffer(h, cap_style="round")
            for l, h, t in cars(area.buffer(16), service)
            if t.get("bridge") not in (None, "no")
        ]
        if bridges
        else []
    )
    return union([g for g in [roads.surface(area.buffer(16), service), *decks] if not g.is_empty])


def tracks(area):
    return union([l.buffer(w / 2) for l, w, k, _ in things.lanes(area.buffer(4))])


def houses(area):
    P, T, L, Lt, W, Wt = world()
    return [P[k][1] for k in T.query(area, predicate="intersects")]


def ponds(area):
    P, T, L, Lt, W, Wt = world()
    return [W[k] for k in Wt.query(area, predicate="intersects")]


def snap(ideal, reach, road, shut, track, kerb=0.8, wall=0.6, step=0.4):
    g = np.arange(-reach, reach + step / 2, step)
    at = np.stack(np.meshgrid(g, g), -1).reshape(-1, 2)
    at = at[np.hypot(*at.T) <= reach] + ideal
    pts = shapely.points(at)
    dr = shapely.distance(road, pts)
    db = shapely.distance(shut, pts)
    dt = shapely.distance(track, pts)
    ok = (dr >= kerb) & (db >= wall) & (dt >= 0.35)
    if not ok.any():
        return None
    cost = np.hypot(*(at - ideal).T) + 1.2 * np.maximum(0, dr - kerb - 0.5)
    cost[~ok] = 1e9
    k = int(cost.argmin())
    return at[k]
