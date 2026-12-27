import collections
import json
import math

import bridges
import kerbs
import numpy as np
import shapely
from drives import drives
from land import world

import drawn

OUT_ARM = (2.4, 10.5)
JOIN = 3.2
KERB = 0.6
WALL = 0.6
TRACK = 0.35
FAR = 22
STRIP = 2.5
EDGE = 0.5


def arms(net, k):
    x, y, r, _ = net["lights"][k]
    c = np.array([x, y])
    out = []
    for w in net["ways"]:
        if w[6] < 0:
            continue
        p = np.array(w[9:], float).reshape(-1, 2)
        ins = [np.hypot(*(p[0] - c)) < r, np.hypot(*(p[-1] - c)) < r]
        if ins[0] == ins[1]:
            continue
        q = p if ins[0] else p[::-1]
        line = shapely.LineString(q)
        if line.length < 3:
            continue
        near, far = (
            np.array(line.interpolate(min(4, line.length / 3)).coords[0]),
            np.array(line.interpolate(min(18, line.length)).coords[0]),
        )
        u = (far - near) / np.hypot(*(far - near))
        into, outof = (w[3], w[2]) if ins[0] else (w[2], w[3])
        out.append(
            {"at": q[0], "u": u, "in": into, "out": outof, "wide": w[4], "half": (into + outof) * w[4] / 2 + 1.3}
        )
    return c, r, out


def phase(axis, d):
    return 0 if abs(d[0] * math.cos(axis) + d[1] * math.sin(axis)) > 0.7 else 1


def lifted(c, r):
    B, G, T = bridges.cover()
    here = shapely.Point(c)
    P, _, L, Lt, *_ = world()
    if not len(T.query(here.buffer(3), predicate="intersects")):
        return False
    ends = [
        t.get("bridge") not in (None, "no")
        for l, t in (L[k] for k in Lt.query(here.buffer(r + 1), predicate="intersects"))
        if t["highway"] not in kerbs.SOFT
        and min(here.distance(shapely.Point(q)) for q in (l.coords[0], l.coords[-1])) < r + 1
    ]
    return bool(ends) and sum(ends) * 2 >= len(ends)


def stand(c, r):
    at, back, paved, ok = drawn.ground(c, r + FAR + 6)
    ok &= (back >= KERB) & (paved >= 0.1)
    B, G, T = bridges.cover()
    pts = shapely.points(at)
    i, k = T.query(pts, predicate="intersects")
    ok[i] = False
    if len(i) and lifted(c, r):
        rim = np.zeros(len(at))
        road = kerbs.road(shapely.Point(c).buffer(r + FAR + 6), False, True)
        high = np.full(len(at), -1e9)
        for a in np.unique(k):
            m = i[k == a]
            z = float(np.median(B[a]["grid"]["z"]))
            m = m[z > high[m]]
            high[m] = z
            rim[m] = shapely.distance(G[a].boundary, pts[m])
        on = high > -1e9
        ok[on] = (rim[on] >= EDGE) & (rim[on] <= STRIP - KERB) & (shapely.distance(road, pts[on]) >= 0.05)
        back = np.where(on, STRIP - rim, back)
    return at[ok], back[ok]


def plan(net, k):
    c, r, A = arms(net, k)
    axis = net["lights"][k][3]
    poles = []
    beams = []
    heads = []
    if not A:
        return poles, beams, heads
    area = shapely.Point(c).buffer(r + FAR + 8)
    shut = kerbs.union(kerbs.houses(area))
    track = kerbs.tracks(area)
    at, back = stand(c, r)
    pts = shapely.points(at)
    free = (shapely.distance(shut, pts) >= WALL) & (shapely.distance(track, pts) >= TRACK)
    at, back = at[free], back[free]

    def snap(ideal, reach, beyond):
        far = np.hypot(*(at - ideal).T)
        good = far <= reach
        if beyond is not None:
            good &= (at - beyond[0]) @ beyond[1] >= beyond[2]
        if not good.any():
            return None
        cost = far + 1.2 * np.maximum(0, back - KERB - 0.5)
        cost[~good] = 1e9
        return at[int(cost.argmin())]

    def pole(ideal, short, reach=7.0, join=JOIN, beyond=None):
        if poles:
            d = [math.dist(p[:2], ideal) for p in poles]
            j = int(np.argmin(d))
            if d[j] < join:
                poles[j][2] = min(poles[j][2], short)
                return j
        at = next((q for far in (reach, FAR) if (q := snap(np.array(ideal), far, beyond)) is not None), None)
        if at is None:
            return None
        d = [math.dist(p[:2], at) for p in poles]
        if d and min(d) < JOIN:
            j = int(np.argmin(d))
            poles[j][2] = min(poles[j][2], short)
            return j
        poles.append([*at, short])
        return len(poles) - 1

    rays = [a for a in A if a["in"]]
    done = set()
    for a in rays:
        h = -a["u"]
        right = np.array([h[1], -h[0]])
        mid = a["at"] + right * (a["out"] + a["in"] / 2 - (a["in"] + a["out"]) / 2) * a["wide"]
        key = (round(math.atan2(*h) * 4), round(float(mid @ right) / 4))
        if key in done:
            continue
        done.add(key)
        shapely.LineString([mid - h * 2, mid + h * 44])
        over = [b for b in A if abs(b["u"] @ right) > 0.45]
        far = max([(b["at"] - mid) @ h + b["half"] / abs(b["u"] @ right) for b in over] or [4.0])
        goes = [b for b in A if b["u"] @ h > 0.7]
        edge = max([(b["at"] - mid) @ right + b["half"] for b in goes] + [a["in"] * a["wide"] / 2 + 1.3])
        left = min([(b["at"] - mid) @ right - b["half"] for b in goes + [a]])
        ph = phase(axis, h)
        ideal = mid + h * (far + 1.2) + right * (edge + 1.0)
        j = pole(ideal, 1)
        if j is not None:
            off = (np.array(poles[j][:2]) - mid) @ right
            long = float(np.clip(off, *OUT_ARM)) if off > 1.6 else 0
            turn = math.atan2(-right[1], -right[0])
            face = math.atan2(-h[1], -h[0])
            if long:
                poles[j][2] = 0
                beams.append([j, turn, long])
                heads.append([j, long, turn, 5.6, face, ph, 0])
            if a["in"] > 2 and long > 6:
                heads.append([j, long - a["wide"] * 1.1, turn, 5.6, face, ph, 0])
            if not long:
                heads.append([j, 0.34, turn if off > 0 else turn + math.pi, 4.6, face, ph, 0])
        s = pole(mid + h * (far + 1.2) + right * (left - 1.0), 1)
        if s is not None and s != j:
            heads.append([s, 0.34, math.atan2(-right[1], -right[0]), 4.4, math.atan2(-h[1], -h[0]), ph, 0])
    pairs = set()
    for a in A:
        u = a["u"]
        side = np.array([-u[1], u[0]])
        near = max([0] + [b["half"] / max(0.45, abs(b["u"] @ side)) for b in A if abs(b["u"] @ side) > 0.45])
        ends = []
        for s in (1, -1):
            ends.append(
                pole(
                    a["at"] + u * (near + 1.6) + side * s * (a["half"] + 1.0),
                    2,
                    6.0,
                    6.0,
                    (a["at"], side * s, a["half"] - 1.5),
                )
            )
        if None in ends or ends[0] == ends[1] or frozenset(ends) in pairs:
            continue
        pairs.add(frozenset(ends))
        ph = phase(axis, side)
        for m, o in (ends, ends[::-1]):
            d = np.array(poles[o][:2]) - poles[m][:2]
            face = math.atan2(d[1], d[0])
            heads.append([m, 0.27, face + math.pi / 2 * (1 if len(heads) % 2 else -1), 2.75, face, ph, 1])
    return poles, beams, heads


def deck(x, y):
    up = bridges.top(x, y)
    return [] if up is None else [round(float(up[0]) + 0.06, 2)]


def shared(P, more):
    num = []
    had = len(P)
    for p in more:
        near = min(range(had), key=lambda q: math.dist(P[q][:2], p[:2]), default=None)
        if near is not None and math.dist(P[near][:2], p[:2]) < JOIN and len(P[near]) == len(p):
            P[near][2] = min(P[near][2], p[2])
            num.append(near)
        else:
            num.append(len(P))
            P.append(p)
    return num


def signals():
    net = json.loads(drives())
    P = []
    B = []
    H = []
    for k in range(len(net["lights"])):
        p, b, h = plan(net, k)
        num = shared(P, [[round(float(x), 2), round(float(y), 2), s] + deck(x, y) for x, y, s in p])
        B += [[num[j], round(t % math.tau, 3), round(l, 2)] for j, t, l in b]
        H += [
            [num[j], round(float(o), 2), round(t % math.tau, 3), z, round(f % math.tau, 3), k, ph, kind]
            for j, o, t, z, f, ph, kind in h
        ]
    return {"poles": P, "beams": B, "heads": H}


if __name__ == "__main__":
    s = signals()
    print(
        {k: len(v) for k, v in s.items()},
        "pole sizes",
        collections.Counter(p[2] for p in s["poles"]),
        "heads for walkers",
        sum(h[7] for h in s["heads"]),
    )
