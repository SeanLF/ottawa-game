"""Cars drive on asphalt: no paving and nothing that stands lies in a driving lane. Reads the files the page is served: sh py.sh check_lanes.py [prefix of the blocks] [list of furniture]
A living street is shared, so it is left out, and so is a lane on a bridge, whose deck check.py reads. Paving lies in a lane where the middle of the lane is farther than EDGE from the asphalt and from the edge of the paving. A thing stands in a lane when less than HALF is free between its solid part and the middle of the lane, half the width of a car.
LIMIT is what was left when guessed paving began to give way to the streets, and may only go down: 126 places and all 20 things lie east of x 2900, where the blocks cannot be built again here, and at the other 65 surveyed paving or a mapped sidewalk runs along a lane."""

import collections
import json
import math
import re
import sys

import numpy as np
import shapely
from land import HERE
from overlap import lanes
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

import drawn

EDGE = 0.3
HALF = 1.0
NEAR = 6.0
LIMIT = {"paving in a lane": 191, "a thing in a lane": 20}
MEANT = {"lift_gate"}


def middles(D):
    return [l for w in D["ways"] if w[6] > 0 and not w[7] for l in lanes(w, [0.0] * len(D["trim"])) if len(l) > 1]


def paved(L, sample=drawn.sample):
    p = np.concatenate(L)
    f, ok = sample(p, ("road", "pave"))
    return p[ok & (f["road"] < -EDGE) & (f["pave"] > EDGE)]


def standing(L, d):
    out = [
        ("signal pole", *p[:2], 0.12, ("signal", n))
        for n, p in enumerate(d["signals"]["poles"])
        if len(p) < 4 or p[3] is None
    ]
    for name, v in d["rows"].items():
        for n, r in enumerate(v):
            k = d["kinds"][r[0]]
            c, s = math.cos(r[3]), math.sin(r[3])
            size = r[6] if len(r) > 6 else 1.0
            if k["city"] < 2 and k["name"] not in MEANT and (len(r) < 6 or r[5] is None):
                out += [
                    (k["name"], r[1] + c * a - s * b, r[2] + s * a + c * b, q * size, (name, n))
                    for a, b, q in k["solid"]
                ]
    if not out:
        return []
    at = shapely.points([o[1:3] for o in out])
    T = shapely.STRtree(shapely.linestrings([l[k : k + 2] for l in L for k in range(len(l) - 1)]))
    (i, _), far = T.query_nearest(at, max_distance=4.0, return_distance=True, all_matches=False)
    found = {}
    for k, v in sorted(zip(i, far - np.array([out[k][3] for k in i])), key=lambda q: -q[1]):
        if v < HALF:
            found[out[k][4]] = (out[k][0], round(float(out[k][1]), 1), round(float(out[k][2]), 1), round(float(v), 2))
    return list(found.values())


def places(p):
    if not len(p):
        return []
    a, b = shapely.STRtree(shapely.points(p)).query(shapely.points(p), predicate="dwithin", distance=NEAR)
    n, own = connected_components(coo_matrix((np.ones(len(a)), (a, b)), (len(p), len(p))))
    return sorted(((int((own == k).sum()), *map(int, p[own == k].mean(0).round())) for k in range(n)), reverse=True)


if __name__ == "__main__":
    drawn.VERSION = (
        sys.argv[1] if len(sys.argv) > 1 else json.loads((HERE / "cache/city/tiles.json").read_text())["prefix"]
    )
    kit = HERE / "page/models/kit"
    f = (
        sys.argv[2]
        if len(sys.argv) > 2
        else max(kit.glob("furniture-*.json"), key=lambda f: int(re.search(r"(\d+)\.json", f.name)[1]))
    )
    L = middles(json.loads((HERE / "cache/city/drives.json").read_text()))
    p = paved(L)
    found = places(p)
    things = standing(L, json.loads(open(f).read()))
    print(drawn.VERSION, sum(map(len, L)) * 2 // 1000, "km of lanes;", len(p) * 2, "m of them under paving")
    got = {"paving in a lane": found, "a thing in a lane": things}
    print("east of the blocks this folder can build:", sum(x >= 2900 for _, x, _ in found), "places")
    print(dict(collections.Counter(t[0] for t in things)))
    for k, most in LIMIT.items():
        print(
            f"{k:20s}",
            len(got[k]),
            "of at most",
            most,
            sorted(got[k], key=lambda v: -v[0] if k[0] == "p" else v[3])[:10],
        )
    sys.exit(any(len(got[k]) > most for k, most in LIMIT.items()))
