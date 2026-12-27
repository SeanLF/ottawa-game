import collections
import json
import math

import bridges
import numpy as np
import place
import shapely
from land import CELL, HERE, world

import drawn

ROUND = 0.34
BACK = 0.5
IN = 0.38
APART = 1.1
EVERY = 90
DRAINS = 40
LONE = 110
SOFT = {"footway", "path", "cycleway", "steps", "pedestrian", "corridor", "elevator", "service"}


def slope(p, e=0.75):
    f = lambda d: drawn.sample(p + d, ("road",))[0]["road"]
    g = np.c_[f([e, 0]) - f([-e, 0]), f([0, e]) - f([0, -e])]
    return g / (np.hypot(*g.T)[:, None] + 1e-6)


def ring(p):
    B, G, T = bridges.cover()
    out = np.zeros(len(p), bool)
    out[T.query(shapely.points(p), predicate="dwithin", distance=1.0)[0]] = True
    return out


def snapped(p, most):
    p = p.astype(float).copy()
    ok = np.ones(len(p), bool)
    for _ in range(4):
        f, seen = drawn.sample(p, ("road",))
        r = f["road"]
        ok &= seen & (abs(r - IN) < most)
        p[ok] += slope(p[ok]) * (IN - r[ok])[:, None]
    f, _ = drawn.sample(p, ("road",))
    return p, ok & (abs(f["road"] - IN) < 0.2)


def along():
    P, T, L, *_ = world()
    for l, t in L:
        if (
            t["highway"] in SOFT
            or t["highway"] == "motorway"
            or t.get("bridge") not in (None, "no")
            or t.get("tunnel") not in (None, "no")
            or l.length < 12
            or l.distance(shapely.Point(0, 0)) > 4600
        ):
            continue
        yield l, t


def ruled(have):
    near = shapely.STRtree(shapely.points(have))
    holes = []
    drains = []
    for l, t in along():
        sd = place.seed("cover", *map(round, l.coords[0]))
        far = lambda q: not len(near.query(shapely.Point(q), predicate="dwithin", distance=LONE))
        for step, out in ((EVERY, holes), (DRAINS, drains)):
            s = step * (0.2 + 0.6 * (sd % 97) / 97)
            while s < l.length:
                a, b = (np.array(l.interpolate(v).coords[0]) for v in (max(0, s - 1), min(l.length, s + 1)))
                u = (b - a) / max(1e-6, np.hypot(*(b - a)))
                n = np.array([-u[1], u[0]]) * (1 if (sd + int(s)) % 2 else -1)
                q = (a + b) / 2 + n * (1.7 if step == EVERY else 3.6)
                if far(q):
                    out.append(q)
                s += step * (0.8 + 0.4 * ((sd * 7 + int(s)) % 89) / 89)
    return holes, drains


def rows():
    C = json.loads((HERE / "cache/city_covers.json").read_text())
    M = np.array([q["at"] for n in ("sanitary", "storm", "combined") for q in C[n]])
    D = np.array([q["at"] for q in C["basin"]])
    more, wet = ruled(np.r_[M, D])
    real = len(M)
    M = np.r_[M, np.array(more).reshape(-1, 2)]
    W = np.array(wet).reshape(-1, 2)
    f, ok = drawn.sample(M, ("road", "pave", "wet"))
    good = ok & ((f["road"] > ROUND + 0.1) | ((f["road"] < -BACK) & (f["pave"] > ROUND))) & (f["wet"] < -0.5) & ~ring(M)
    out = []
    taken = place.Near()

    def add(p, turn, grate, sd):
        if taken.within(*p, APART):
            return
        taken.add(p)
        out.append([round(float(p[0]), 2), round(float(p[1]), 2), round(float(turn), 2), grate, sd])

    for p, k in zip(M[good], np.flatnonzero(good)):
        sd = place.seed("round", round(p[0], 1), round(p[1], 1))
        add(p, sd % 628 / 100, 0, sd)
    n = len(out)
    f, _ = drawn.sample(D, ("road",))
    inner = f["road"] > 1.6
    kerb, ok1 = snapped(D, 1.5)
    kerb2, ok2 = snapped(W, 3.4)
    g = slope(D)
    side = slope(kerb)
    far = ring(D)
    far2 = ring(kerb2)
    side2 = slope(kerb2)
    turn = lambda d: math.atan2(d[1], d[0]) + math.pi / 2
    for k in range(len(D)):
        q, d = (D[k], g[k]) if inner[k] else (kerb[k], side[k])
        if not far[k] and (f["road"][k] < drawn.SEES - 0.1 if inner[k] else ok1[k]):
            add(q, turn(d), 1, place.seed("drain", round(q[0], 1), round(q[1], 1)))
    for k in range(len(W)):
        if ok2[k] and not far2[k]:
            add(kerb2[k], turn(side2[k]), 1, place.seed("drain", round(kerb2[k][0], 1), round(kerb2[k][1], 1)))
    lined = set(
        drawn.crosswalks().query(shapely.points([r[:2] for r in out]), predicate="dwithin", distance=ROUND + 0.1)[0]
    )
    out = [r for k, r in enumerate(out) if k not in lined]
    print(len(lined), "left out because they lie on a crosswalk")
    f, _ = drawn.sample(np.array([r[:2] for r in out]), ("way",))
    lost = f["way"] < ROUND + 0.08
    for r, off in zip(out, lost):
        r[3] += 2 * int(off)
    print(int((~lost).sum()), "of", len(out), "also lie on a Solarpunk path")
    print(
        real,
        "city manholes and",
        len(D),
        "city drains;",
        len(more),
        "and",
        len(wet),
        "by rule where the city has none;",
        n,
        "covers and",
        len(out) - n,
        "drains lie",
    )
    return out


def blocks(rows):
    out = collections.defaultdict(list)
    for r in rows:
        out[f"{int(r[0] // CELL)},{int(r[1] // CELL)}"].append(r)
    return dict(sorted(out.items()))


if __name__ == "__main__":
    rows()
