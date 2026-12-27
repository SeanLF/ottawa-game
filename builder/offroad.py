"""Things step off a street that was drawn anew: sh py.sh offroad.py <folder of data with the old blocks> <folder with the new ones> <list of furniture> <new list>
What stood beside the road in the old blocks and stands on it in the new ones, or stands in a driving lane, goes to the nearest free place at the kerb. A thing that finds none within REACH, or would leave less than place.FREE to walk on, is left out. Signs and lights are thin and may go farther. A post of the traffic lights is never left out, only named. Use it when the ground changes and the source lists that furniture.py needs are not at hand."""

import json
import math
import pathlib
import sys

import check_lanes
import kerbs
import numpy as np
import place
import shapely

import drawn
from furniture import cell

NOWHERE = shapely.Point(1e7, 1e7)
REACH = 6.0
FAR = {"signal pole": 9.0, "stop_sign": 9.0, "yield_sign": 9.0}
KERB = 0.6
TOUCH = 0.08
EAST = 2900


def solid(kind, r):
    c, s = math.cos(r[3]), math.sin(r[3])
    size = r[6] if len(r) > 6 else 1.0
    return [(r[1] + c * a - s * b, r[2] + s * a + c * b, q * size) for a, b, q in kind["solid"]]


def listed(d):
    """Every thing of today that stands on the ground, by its place in the list: its middle and its solid discs."""
    out = {
        ("signal", n): (p[:2], [(*p[:2], 0.12)])
        for n, p in enumerate(d["signals"]["poles"])
        if len(p) < 4 or p[3] is None
    }
    for name, rows in d["rows"].items():
        for n, r in enumerate(rows):
            k = d["kinds"][r[0]]
            if k["city"] < 2 and k["name"] not in check_lanes.MEANT and k["solid"] and (len(r) < 6 or r[5] is None):
                out[name, n] = (r[1:3], solid(k, r))
    return out


def step(at, discs, lanes, others, ground, reach=REACH):
    """The nearest free place for a thing: off the road, off the lanes, and clear of houses, bike paths and other things."""
    wide = max(math.hypot(x - at[0], y - at[1]) + r for x, y, r in discs)
    area = shapely.Point(at).buffer(reach + 4)
    road, houses, track = ground(area)
    shut = shapely.union_all([NOWHERE, *houses, *others])
    track = shapely.union_all([NOWHERE, track])
    road = shapely.union_all([NOWHERE, road, *(l.buffer(check_lanes.HALF) for l in lanes)])
    to = kerbs.snap(np.array(at, float), reach, road, shut, track, kerb=max(KERB, wide + 0.2), wall=wide + 0.3)
    if to is None:
        return None
    here = shapely.Point(to)
    return (
        to
        if reach > REACH
        or max(here.distance(road), min((here.distance(h) for h in houses), default=99.0)) - wide >= place.FREE - 0.1
        else None
    )


def ground(area):
    return kerbs.road(area), kerbs.houses(area), kerbs.tracks(area)


def moved(d, wrong, lanes, ground=ground):
    """The list with each wrong thing at its new place, and what was moved, left out and left standing."""
    all_ = listed(d)
    keys = list(all_)
    T = shapely.STRtree(shapely.points([all_[k][0] for k in keys]))
    L = shapely.linestrings([l[k : k + 2] for l in lanes for k in range(len(l) - 1)]) if lanes else []
    LT = shapely.STRtree(L)
    d = json.loads(json.dumps(d))
    told = []
    gone = set()
    new = []
    put = {}
    for key in wrong:
        name = "signal pole" if key[0] == "signal" else d["kinds"][d["rows"][key[0]][key[1]][0]]["name"]
        reach = FAR.get(name, REACH)
        at, discs = all_[key]
        here = shapely.Point(at)
        near = [keys[k] for k in T.query(here, predicate="dwithin", distance=reach + 3) if keys[k] != key]
        others = [shapely.Point(x, y).buffer(r) for k in near if k not in gone for x, y, r in put.get(k, all_[k][1])]
        to = step(
            at, discs, [L[k] for k in LT.query(here, predicate="dwithin", distance=reach + 3)], others, ground, reach
        )
        told.append((name, *(round(float(v), 1) for v in at), None if to is None else [round(float(v), 1) for v in to]))
        if to is None:
            if key[0] != "signal":
                gone.add(key)
            continue
        by = np.asarray(to) - at
        put[key] = [(x + by[0], y + by[1], r) for x, y, r in discs]
        r = d["signals"]["poles"][key[1]] if key[0] == "signal" else d["rows"][key[0]][key[1]]
        k = 0 if key[0] == "signal" else 1
        r[k : k + 2] = [round(float(v), 2) for v in to]
        if k and cell(r) != key[0]:
            gone.add(key)
            new.append(r)
    for name in {k[0] for k in gone}:
        d["rows"][name] = [r for n, r in enumerate(d["rows"][name]) if (name, n) not in gone]
    for r in new:
        d["rows"].setdefault(cell(r), []).append(r)
    return d, told


def roads(folder, p):
    drawn.ROOT = pathlib.Path(folder)
    drawn.block.cache_clear()
    return drawn.sample(p, ("road",))[0]["road"]


if __name__ == "__main__":
    was, now, source, to = sys.argv[1:]
    drawn.VERSION = json.loads((kerbs.roads.HERE / "cache/city/tiles.json").read_text())["prefix"]
    d = json.loads(open(source).read())
    L = check_lanes.middles(json.loads((kerbs.roads.HERE / "cache/city/drives.json").read_text()))
    all_ = listed(d)
    flat = [(k, *q) for k, (_, discs) in all_.items() for q in discs]
    p = np.array([q[1:3] for q in flat])
    r = np.array([q[3] for q in flat])
    a, b = roads(was, p), roads(now, p)
    lane = shapely.STRtree(shapely.linestrings([l[k : k + 2] for l in L for k in range(len(l) - 1)]))
    (i, _), far = lane.query_nearest(shapely.points(p), max_distance=4.0, return_distance=True, all_matches=False)
    near = np.full(len(p), 9.0)
    near[i] = far
    hit = (b > TOUCH - r) & (a <= TOUCH - r) | (near - r < check_lanes.HALF)
    wrong = list(dict.fromkeys(flat[k][0] for k in np.flatnonzero(hit & (p[:, 0] < EAST))))
    d, told = moved(d, wrong, L)
    [print(*t) for t in told]
    print(len(told), "wrong,", sum(t[3] is not None for t in told), "moved")
    open(to, "w").write(json.dumps(d, separators=(",", ":")))
