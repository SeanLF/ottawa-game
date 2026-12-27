import collections
import json
import math
import sys

import bridges
import numpy as np
import place
import shapely
from check_signals import ASPHALT
from land import CELL, HERE, world

import drawn

LIMIT = {
    "on a road": 0,
    "on a bike lane": 0,
    "on a walking line": 0,
    "in a building": 0,
    "in front of a door": 0,
    "less than 1.8 m free": 0,
    "two things in one place": 0,
    "on the solarpunk way": 0,
    "in water": 0,
    "play beside a war memorial or a cemetery": 0,
    "inside a piece of the placed layer": 0,
    "a roof over a tree trunk": 0,
    "a seat or table against a tree trunk": 0,
}
FIXED = {k["name"] for k in place.kinds() if not k.get("reach", 3)} | {"blade_high", "blade_low", "cups"}
TOUCH = 0.08


def discs(kind, x, y, face, size):
    return [
        (x + dx, y + dy, r * size)
        for dx, dy, r in (
            [
                (math.cos(face) * a - math.sin(face) * b, math.sin(face) * a + math.cos(face) * b, r)
                for a, b, r in kind["solid"]
            ]
            or [(0, 0, 0.05)]
        )
    ]


LAMPS = {"two lamps side by side": 0, "a wall light drawn as a post": 0, "a bridge lamp off the sidewalk strip": 0}


def lamps(rows, K):
    S = [r for r in rows if K[r[0]].get("family") == "lamp"]
    at = np.array([r[1:3] for r in S])
    T = shapely.STRtree(shapely.points(at))
    out = {k: [] for k in LAMPS}
    for a, b in T.query(shapely.points(at), predicate="dwithin", distance=9.9).T:
        if a < b and not place.across(*at[a], *at[b]):
            out["two lamps side by side"].append((9.9 - math.dist(at[a], at[b]), S[a][0], *S[a][1:3]))
    wall = np.array(
        [
            [s.centroid.x, s.centroid.y]
            for i, t, s in place.known()
            if t.get("highway") == "street_lamp" and t.get("lamp_mount", "").startswith("wall")
        ]
    )
    other = np.array(
        [
            [s.centroid.x, s.centroid.y]
            for i, t, s in place.known()
            if t.get("highway") == "street_lamp" and not t.get("lamp_mount", "").startswith("wall")
        ]
    )
    for q in wall:
        if min(np.hypot(*(at - q).T)) < 0.3 and min(np.hypot(*(other - q).T)) > 4.5:
            out["a wall light drawn as a post"].append((1.0, "lamp", *q))
    B, G, BT = bridges.cover()
    for r in S:
        if r[5] is None:
            continue
        rim = [
            G[k].boundary.distance(shapely.Point(r[1:3]))
            for k in BT.query(shapely.Point(r[1:3]), predicate="intersects")
        ]
        if not rim or not any(0.2 < v < 2.1 for v in rim):
            out["a bridge lamp off the sidewalk strip"].append((max(rim or [9]), r[0], *r[1:3]))
    P, _, L, Lt, *_ = world()
    box = shapely.box(-3072, -3072, 3072, 3072)
    street = [
        l
        for l, t in L
        if t["highway"] not in ("footway", "path", "cycleway", "steps", "pedestrian", "corridor", "elevator", "service")
    ]
    km = sum(l.intersection(box).length for l in street) / 1000
    here = at[(abs(at) < 3072).all(1)]
    near = len(set(shapely.STRtree(street).query(shapely.points(here), predicate="dwithin", distance=16)[0]))
    print(len(S), "lamps;", near, "along streets =", round(near / km, 1), "per km of", round(km), "km")
    return out


def trunks(rows, K):
    cells = collections.defaultdict(list)
    out = []
    for n, r in enumerate(rows):
        if K[r[0]].get("trunk") and r[5] is None:
            cells[drawn.of(*r[1:3])].append(n)
    for (i, j), list_ in cells.items():
        T = [b["trees"] for u in (-1, 0, 1) for v in (-1, 0, 1) if (b := drawn.block(i + u, j + v))]
        T = np.concatenate(T) if T else np.zeros((0, 6))
        for n in list_:
            name, x, y, face, _, _, size, _ = rows[n]
            k = K[name]
            near = T[(np.hypot(T[:, 0] - x, T[:, 1] - y) < 9) & ((T[:, 5] == 0) | (k["city"] != 1))]
            if not len(near):
                continue
            gap = min(
                float(
                    (np.hypot(near[:, 0] - x - a, near[:, 1] - y - b) - np.minimum(0.45, 0.1 + near[:, 3] * 0.02)).min()
                )
                - r
                for a, b, r in place.feet({**k, "solid": k["solid"]}, face, size)
            )
            if gap < k["trunk"] - 0.02:
                out.append((n, k["trunk"] - gap, x, y))
    return out


def check():
    see, ok = drawn.sample(list(ASPHALT.values()), ("road",))
    if not (ok & (see["road"] > 0)).all():
        sys.exit("the check cannot see the road where cars drive")
    K = {k["name"]: k for k in place.kinds()}
    rows = [
        r for r in json.loads(open(sys.argv[1] if len(sys.argv) > 1 else HERE / "cache/rows.json").read()) if r[0] in K
    ]
    P, T, L, Lt, W, Wt = world()
    foot, Ft, road, Rt = place.lines()
    bad = collections.defaultdict(list)
    D = []
    for n, (name, x, y, face, seed, z, size, words) in enumerate(rows):
        if z is None and name not in FIXED:
            D += [(a, b, r, n) for a, b, r in discs(K[name], x, y, face, size)]
    A = np.array(D)
    at = A[:, :2]
    r = A[:, 2]
    who = A[:, 3].astype(int)
    city = np.array([K[rows[n][0]]["city"] for n in who])
    f, ok = drawn.sample(at, ("road", "way", "wet"))
    pts = shapely.points(at)
    now = city < 2

    def tell(what, mask, how):
        for k in np.flatnonzero(mask):
            bad[what].append((float(how[k]), rows[who[k]][0], *rows[who[k]][1:3]))

    tell("on a road", now & ok & (f["road"] > -r + TOUCH), f["road"] + r)
    tell("on the solarpunk way", (city != 1) & ok & (f["way"] > -r + TOUCH), f["way"] + r)
    tell("in water", ok & (f["wet"] > -r + TOUCH), f["wet"] + r)
    i, j = T.query(pts, predicate="within")
    hit = np.zeros(len(at), bool)
    hit[i] = True
    tell("in a building", hit, r)
    i, j = Ft.query(pts, predicate="dwithin", distance=r + 0.25)
    hit = np.zeros(len(at), bool)
    hit[i] = True
    tell("on a walking line", hit, r)
    doors = np.array(place.doors())
    near = shapely.STRtree(shapely.points(doors)).query(pts, predicate="dwithin", distance=r + 1.2)[0]
    hit = np.zeros(len(at), bool)
    hit[near] = True
    tell("in front of a door", hit, r)
    lane = np.full(len(at), 9.0)
    cells = np.floor(at / CELL).astype(int)
    for c in np.unique(cells, axis=0):
        b = drawn.block(*map(int, c))
        k = np.flatnonzero((cells == c).all(1))
        if b and len(b["lanes"]):
            lane[k] = (shapely.distance(b["lanes"][:, None], pts[k][None]) - b["wide"][:, None]).min(0) - r[k]
    tell("on a bike lane", lane < -TOUCH, -lane)
    B = shapely.STRtree([p[1] for p in P])
    i, wall = B.query_nearest(pts, return_distance=True, all_matches=False)
    gap = np.full(len(at), 99.0)
    gap[i[0]] = wall
    free = np.maximum(gap, -f["road"]) - r
    tell("less than 1.8 m free", now & ok & (-f["road"] < drawn.SEES) & (free < place.FREE - 0.1), -free)
    pair = shapely.STRtree(pts).query(pts, predicate="dwithin", distance=1.9)
    for a, b in pair.T:
        if (
            a < b
            and who[a] != who[b]
            and (city[a] == city[b] or 0 in (city[a], city[b]))
            and math.hypot(*(at[a] - at[b])) < r[a] + r[b] - TOUCH
        ):
            bad["two things in one place"].append(
                (
                    r[a] + r[b] - math.hypot(*(at[a] - at[b])),
                    rows[who[a]][0] + " and " + rows[who[b]][0],
                    *map(float, at[a].round(1)),
                )
            )
    for n, far, x, y in trunks(rows, K):
        bad[
            "a roof over a tree trunk" if K[rows[n][0]]["trunk"] > 1 else "a seat or table against a tree trunk"
        ].append((far, rows[n][0], x, y))
    bad["inside a piece of the placed layer"] = [(1.0, *rows[n][:3]) for n in place.within_others(rows)]
    bad["play beside a war memorial or a cemetery"] = [(1.0, *rows[n][:3]) for n in place.loud(rows)]
    print(len(rows), "things,", len(at), "solid places checked")
    worst = 0
    bad.update(lamps(rows, K))
    for what, limit in {**LIMIT, **LAMPS}.items():
        v = sorted(bad[what], reverse=True)
        worst += len(v) > limit
        print(
            f"{what:42} {len(v):4} of at most {limit}",
            [(k, round(x), round(y), round(h, 2)) for h, k, x, y in v[:4]] if v else "",
        )
    count = collections.Counter(r[0] for r in rows)
    print({k["name"]: count[k["name"]] for k in place.kinds()})
    return worst


if __name__ == "__main__":
    sys.exit(check() > 0)
