import collections
import json
import sys

import numpy as np
import shapely

import bridges
import drawn
import place
from land import CELL, HERE, world

LIMIT = {"road": -0.45, "pave": 0.3, "wet": -0.2}
WALK = 0.65
DOOR = 1.0
LANE = 0.15
HOUSE = 0.4
SOLID = 0.05


def spread(f):
    out = []
    who = []
    for name, lines in f["rows"].items():
        i, j = map(int, name.split(","))
        for n, l in enumerate(lines):
            c = np.cumsum(np.reshape(l[3:], (-1, 2)), axis=0) / 100 + [i * CELL, j * CELL]
            g = shapely.LineString(c)
            s = np.linspace(0, g.length, max(2, int(g.length / 0.25) + 1))
            p = shapely.get_coordinates(shapely.line_interpolate_point(g, s))
            out.append(p)
            who += [(name, n)] * len(p)
            if (c < np.array([i, j]) * CELL - 0.011).any() or (c > np.array([i + 1, j + 1]) * CELL + 0.011).any():
                yield "outside its block", c[0]
    p = np.concatenate(out)
    at = shapely.points(p)
    f_, ok = drawn.sample(p, tuple(LIMIT))
    foot, Ft, *_ = place.lines()
    P, *_ = world()
    B, G, BT = bridges.cover()
    D = shapely.STRtree([shapely.Point(q) for q in place.doors()])
    H = shapely.STRtree([h.buffer(-HOUSE) for _, h, _ in P])
    for k, most in LIMIT.items():
        yield from ((f"on {k}", p[n]) for n in np.flatnonzero(ok & (f_[k] > most)))
    yield from (("outside the drawn city", p[n]) for n in np.flatnonzero(~ok))
    for say, tree, how in (
        ("on a walking line", Ft, {"predicate": "dwithin", "distance": WALK}),
        ("before a door", D, {"predicate": "dwithin", "distance": DOOR}),
        ("on a bridge", BT, {"predicate": "intersects"}),
        ("in a house", H, {"predicate": "intersects"}),
    ):
        yield from ((say, p[n]) for n in np.unique(tree.query(at, **how)[0]))
    cells = np.floor(p / CELL).astype(int)
    for c in np.unique(cells, axis=0):
        b = drawn.block(*map(int, c))
        if b is None or not len(b["lanes"]):
            continue
        q = np.flatnonzero((cells == c).all(1))
        t = shapely.STRtree(b["lanes"])
        a, k = t.query(at[q], predicate="dwithin", distance=float(np.max(b["wide"])) + LANE)
        hit = shapely.distance(at[q][a], t.geometries[k]) < np.asarray(b["wide"])[k] + LANE
        yield from (("on a bike lane", p[n]) for n in q[np.unique(a[hit])])
    K = {k["name"]: k for k in place.kinds()}
    S = np.array(
        [
            (r[1] + np.cos(r[3]) * a - np.sin(r[3]) * b, r[2] + np.sin(r[3]) * a + np.cos(r[3]) * b, q * r[6])
            for r in json.loads((HERE / "cache/rows_out.json").read_text())
            if K[r[0]]["city"] < 2
            for a, b, q in K[r[0]]["solid"]
        ]
    ).reshape(-1, 3)
    a, k = shapely.STRtree(shapely.points(S[:, :2])).query(at, predicate="dwithin", distance=2.0)
    hit = np.hypot(*(p[a] - S[k, :2]).T) < S[k, 2] + SOLID
    yield from (("through a thing", p[n]) for n in np.unique(a[hit]))


if __name__ == "__main__":
    from furniture import KIT, LINES

    f = json.loads((KIT / LINES).read_text())
    bad = collections.defaultdict(list)
    for say, q in spread(f):
        bad[say].append([round(float(v), 1) for v in q])
    for say, q in sorted(bad.items(), key=lambda v: -len(v[1])):
        print(len(q), say, q[:4])
    print(sum(map(len, f["rows"].values())), "lines", sum(map(len, bad.values())), "faults")
    sys.exit(bool(bad))
