import collections
import math

import numpy as np
import osm
import place
import shapely
from land import local, world

import drawn

SIGNALS = 26.0
WIDE = 15.0
TWIN = 9.0
ROW = 14.0
ALONE = 9.0
AHEAD = {
    ("highway", "stop"): "stop_sign",
    ("highway", "give_way"): "yield_sign",
    ("barrier", "lift_gate"): "lift_gate",
    ("highway", "speed_display"): "speed_board",
}
FRENCH = (
    "Rue ",
    "Boulevard ",
    "Avenue ",
    "Chemin ",
    "Montée ",
    "Promenade ",
    "Place ",
    "Impasse ",
    "Allée ",
    "Carré ",
    "Autoroute ",
    "Pont ",
    "Côte ",
)


def net():
    ways, _ = osm.osm()
    on = collections.defaultdict(list)
    at = {}
    for w in ways.values():
        if not osm.drivable(w["tags"]) and w["tags"].get("highway") != "service":
            continue
        p = local([(q["lon"], q["lat"]) for q in w["geometry"]])
        at[w["id"]] = np.array(p)
        for k, n in enumerate(w["nodes"]):
            on[n].append((w["id"], k))
    return ways, on, at


def arms(on, at, n):
    return sum((k > 0) + (k < len(at[w]) - 1) for w, k in on[n])


def travel(ways, on, at, node, tags):
    w, k = on[node][0]
    p = at[w]
    how = tags.get("direction")
    ids = ways[w]["nodes"]

    def ahead(s):
        far = 0.0
        j = k
        while 0 <= j + s < len(p):
            far += np.hypot(*(p[j + s] - p[j]))
            j += s
            if arms(on, at, ids[j]) > 2:
                return far
            if far > 60:
                break
        return 1e9

    if how in ("forward", "backward"):
        s = 1 if how == "forward" else -1
    else:
        a, b = ahead(1), ahead(-1)
        if ways[w]["tags"].get("oneway") == "yes":
            s = 1
        elif min(a, b) > 45:
            return None
        else:
            s = 1 if a <= b else -1
    q = p[k + s] if 0 <= k + s < len(p) else 2 * p[k] - p[k - s] if 0 <= k - s < len(p) else None
    if q is None:
        return None
    d = q - p[k]
    l = np.hypot(*d)
    return p[k], d / l if l > 0.05 else None


def twin(had, x, y, face):
    return any(math.hypot(x - a, y - b) < TWIN and math.cos(face - f) > 0.8 for a, b, f in had)


def approaches(ways, on, at, node, tags):
    if arms(on, at, node) > 2:
        if tags.get("highway") == "stop" and tags.get("stop") != "all" and tags.get("direction") != "both":
            return [(None, None)]
        out = []
        for w, k in on[node]:
            p = at[w]
            one = ways[w]["tags"].get("oneway") == "yes"
            for s in (1, -1):
                if 0 <= k + s < len(p) and not (one and s == 1):
                    e = p[k + s] - p[k]
                    l = np.hypot(*e)
                    out.append((p[k] + e / l * 7, -e / l))
        return out
    go = travel(ways, on, at, node, tags)
    if go is None or go[1] is None:
        return [(None, None)]
    return [go, (go[0], -go[1])] if tags.get("direction") == "both" else [go]


def kerbside(p, d, back=0.3):
    n = np.array([d[1], -d[0]])
    o = np.arange(-2.0, WIDE, 0.25)
    f, ok = drawn.sample(p + n * o[:, None], ("road",))
    inside = ok & (f["road"] > 0.2)
    if not inside[:26].any():
        return None
    first = int(np.argmax(inside))
    out = np.flatnonzero(ok[first:] & (f["road"][first:] < -0.35))
    return p + n * (o[first + out[0]] + back) if len(out) else None


def signs(K, taken, rows, box=None):
    ways, on, at = net()
    count = collections.Counter()
    lost = collections.Counter()
    told = collections.defaultdict(list)
    lights = [s.centroid.coords[0] for i, t, s in place.known() if t.get("highway") == "traffic_signals"]
    LT = shapely.STRtree(shapely.points(lights))
    named = [(l, t["name"]) for l, t in world()[2] if t.get("name")]
    NT = shapely.STRtree([l for l, _ in named])
    said = lambda q: named[int(NT.nearest(shapely.Point(q)))][1].startswith(FRENCH)
    for id_, t, shape in place.known():
        name = next((v for (k, q), v in AHEAD.items() if t.get(k) == q), None)
        if name is None or shape.geom_type != "Point" or (box is not None and not box.contains(shape)):
            continue
        node = int(id_[1:])
        kind = K[name]
        if drawn.block(*drawn.of(shape.x, shape.y)) is None:
            lost["no block"] += 1
            continue
        if node not in on:
            if name in ("speed_board",):
                spot = place.settle(shape.x, shape.y, {**kind, "reach": 4}, taken)
                face = place.facing(kind, t, shape.x, shape.y, 0)
                spot and place.put(kind, *spot, face, place.seed(id_), taken, rows, words=[kind["says"][said(spot)]])
                count[name] += bool(spot)
                lost[name] += not spot
            else:
                lost[name + " off the net"] += 1
            continue
        if name in ("stop_sign", "yield_sign") and len(LT.query(shape, predicate="dwithin", distance=SIGNALS)):
            lost[name + " at signals"] += 1
            continue
        for turn, (p, d) in enumerate(approaches(ways, on, at, node, t)):
            if d is None:
                lost[name + " no direction"] += 1
                continue
            q = next((q for back in (0, 3, 6, 9) if (q := kerbside(p - d * back, d)) is not None), None)
            if q is None:
                lost[name + " no kerb"] += 1
                continue
            face = math.atan2(-d[1], -d[0])
            spot = place.settle(*q, kind, taken, face)
            if spot is None:
                lost[name + " no room"] += 1
                continue
            if twin(told[name], *spot[:2], face):
                lost[name + " twice"] += 1
                continue
            told[name].append((*spot[:2], face))
            words = list(kind.get("says", ()))
            place.put(
                kind,
                *spot,
                face,
                place.seed(id_, turn),
                taken,
                rows,
                words=[words[said(spot) % len(words)]] if words else (),
            )
            count[name] += 1
    print("beside the road", dict(count), "left out", dict(lost), flush=True)


def mouths():
    ways, _ = osm.osm()
    roads = [
        l
        for l, t in world()[2]
        if t["highway"] in {"residential", "tertiary", "secondary", "primary", "unclassified", "living_street"}
    ]
    T = shapely.STRtree(roads)
    out = []
    for w in ways.values():
        t = w["tags"]
        if (
            t.get("highway") != "pedestrian"
            or t.get("area") == "yes"
            or t.get("indoor")
            or t.get("bridge")
            or t.get("tunnel")
        ):
            continue
        p = np.array(local([(q["lon"], q["lat"]) for q in w["geometry"]]))
        for a, b in ((p[0], p[1]), (p[-1], p[-2])):
            if len(T.query(shapely.Point(a), predicate="dwithin", distance=3.0)):
                d = b - a
                out.append((a, d / np.hypot(*d), t.get("name", "")))
    return out


def ends(K, taken, rows, box=None):
    c = K["bollard"]
    f = K["planter_fir"]
    n = collections.Counter()
    P, PT, *_ = world()
    had = [r[1:3] for r in rows if r[0] == "bollard"]
    for a, d, name in mouths():
        if box is not None and not box.contains(shapely.Point(a)):
            continue
        o = np.arange(0, 16, 0.25)
        g, ok = drawn.sample(a + d * o[:, None], ("road",))
        dry = np.flatnonzero(ok & (g["road"] < -1.1))
        if not len(dry):
            continue
        m = a + d * o[dry[0]]
        s = np.array([-d[1], d[0]])
        u = np.arange(-9, 9.01, 0.25)
        q = m + s * u[:, None]
        h = PT.query(shapely.points(q), predicate="dwithin", distance=0.9)[0]
        g, ok = drawn.sample(q, ("road",))
        free = ok & (g["road"] < -0.6)
        free[np.unique(h)] = False
        mid = len(u) // 2
        if not free[mid]:
            continue
        lo = mid
        hi = mid
        while lo > 0 and free[lo - 1]:
            lo -= 1
        while hi < len(u) - 1 and free[hi + 1]:
            hi += 1
        wide = u[hi] - u[lo]
        many = int(min(7, wide // 2.1))
        closed = any(math.dist(m, q) < ROW for q in had)
        if many < 2:
            continue
        for k in range(many + 1):
            v = u[lo] + wide * k / many
            at = m + s * v
            kind = f if k in (0, many) and wide > 6 else c
            if closed and kind is c:
                continue
            at = at + (s * (0.75 if k == 0 else -0.75) + d * 1.6 if kind is f else 0)
            face = math.atan2(-d[1], -d[0])
            spot = place.settle(
                *at, {**kind, "reach": 0.9, "clear": {**kind["clear"], "walk": 0.45, "road": 0.4}}, taken, face
            )
            if spot:
                place.put(kind, *spot, face, place.seed(name, k), taken, rows)
                n[kind["name"]] += 1
    print("at the ends of pedestrian streets", dict(n), flush=True)


def squares(K, taken, rows, box=None, pace=17.0):
    f = K["planter_fir"]
    ways, _ = osm.osm()
    n = 0
    had = [r[1:3] for r in rows if r[0] == f["name"]]
    for w in ways.values():
        t = w["tags"]
        if t.get("highway") != "pedestrian" or t.get("area") != "yes" or t.get("indoor") or len(w["geometry"]) < 4:
            continue
        p = np.array(local([(q["lon"], q["lat"]) for q in w["geometry"]]))
        s = shapely.Polygon(p).buffer(0)
        if s.area < 150 or (box is not None and not box.intersects(s)):
            continue
        core = s.buffer(-1.6)
        for ring in [core] if core.geom_type == "Polygon" else list(core.geoms):
            if ring.is_empty:
                continue
            l = ring.exterior
            for v in np.arange(pace / 2, l.length - pace / 3, pace):
                q = np.array(l.interpolate(v).coords[0])
                e = np.array(l.interpolate(v + 0.5).coords[0]) - q
                g, ok = drawn.sample([q], ("road",))
                if (
                    not ok[0]
                    or not -7 < g["road"][0] < -0.8
                    or any(math.dist(q, o) < ALONE for o in had)
                    or place.solemn().query(shapely.Point(q), predicate="dwithin", distance=45).size
                ):
                    continue
                face = math.atan2(e[1], e[0]) + math.pi / 2
                spot = place.settle(*q, {**f, "reach": 1.2}, taken, face)
                if spot:
                    place.put(f, *spot, face, place.seed(w["id"], round(v)), taken, rows)
                    had.append(spot[:2])
                    n += 1
    print("at the edges of squares", n, "planters", flush=True)


def put(K, taken, rows, box=None):
    signs(K, taken, rows, box)
    ends(K, taken, rows, box)
    squares(K, taken, rows, box)
