import collections
import json
import sys

import shapely

import drawn
import furniture
from check_signals import ASPHALT, CELL, SCALE, edge, read, stands

IN = 0.3
KERB = min(8.0, drawn.SEES)
APART = 1.0
ROUND = 0.34


def wrong(x, y, sort):
    if edge(x, y) is not None:
        return "on a bridge"
    road = read(x, y, "drive", "R")
    if road is None:
        return "no picture"
    road /= SCALE
    if (read(x, y, "mask", "B") or -1) > 0:
        return "in water"
    if sort & 1:
        return "" if 0 < road < KERB else "a drain away from the kerb"
    return "" if road > IN or not stands(x, y)[0] else "a cover off the road and the sidewalk"


def check(blocks):
    if any(wrong(x, y, 0) for x, y in ASPHALT.values()) or wrong(150, 445, 0) != "on a bridge":
        sys.exit("the check cannot see the road or Plaza Bridge")
    rows = [(k, r) for k, v in blocks.items() for r in v]
    bad = collections.defaultdict(list)
    blind = 0
    for k, (x, y, _, sort, _) in rows:
        why = wrong(x, y, sort)
        unseen = read(x, y, "drive", "R") is None
        blind += unseen
        if why and why != "no picture":
            bad[why].append((round(x), round(y)))
        if k != f"{int(x // CELL)},{int(y // CELL)}":
            bad["in the wrong block"].append((round(x), round(y)))
        if not unseen and not sort & 2 and (read(x, y, "mask", "R") or -1) / 16 < IN:
            bad["off the Solarpunk path"].append((round(x), round(y)))
    at = shapely.points([r[:2] for _, r in rows])
    bad["on a crosswalk"] = [
        tuple(map(round, rows[a][1][:2]))
        for a in set(drawn.crosswalks().query(at, predicate="dwithin", distance=ROUND)[0])
    ]
    bad["two in one place"] = [
        tuple(map(round, rows[a][1][:2]))
        for a, b in shapely.STRtree(at).query(at, predicate="dwithin", distance=APART).T
        if a < b
    ]
    print(
        len(rows),
        "covers and drains,",
        blind,
        "of them where no block is drawn;",
        {k: (len(v), v[:5]) for k, v in bad.items() if v} or "all in place",
    )
    return sum(map(len, bad.values()))


if __name__ == "__main__":
    sys.exit(
        check(json.loads(open(sys.argv[1] if len(sys.argv) > 1 else furniture.KIT / furniture.NAME).read())["covers"])
        > 0
    )
