"""The airport for the planes: runways, the places where they stand, and the way between both along the real taxiways."""

import json
import math
import pathlib
import sys

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "page/models/far"
BRIDGES = HERE / "airport_bridges.json"
AT = (2060.0, -10924.0)
NEAR = 4500
SPAN = 36.0
LONG = 38.0
GAP = 4.0
DOOR = (13.0, 4.6)
CAB = 1.3
HOLD = 1.7
EXIT = 1500.0
SEATS = 6


def ends(runway):
    """Both directions of a runway: threshold, the way it points, its length."""
    a, b = np.array(runway[0]), np.array(runway[-1])
    n = float(np.hypot(*(b - a)))
    return [(a, (b - a) / n, n), (b, (a - b) / n, n)]


def network(ways):
    """The taxiways as a graph: every crossing and every bend is a node."""
    import shapely
    from scipy.sparse import coo_matrix

    at = {}
    rows = []
    for g in shapely.get_parts(shapely.union_all([shapely.linestrings(np.round(w, 1)) for w in ways])):
        ids = [at.setdefault(tuple(np.round(p, 1)), len(at)) for p in shapely.get_coordinates(g)]
        rows += [(a, b) for a, b in zip(ids, ids[1:]) if a != b]
    P = np.array(list(at))
    i, j = np.array(rows).T
    d = np.hypot(*(P[i] - P[j]).T)
    return P, coo_matrix((d, (i, j)), (len(P), len(P))).tocsr()


def bodied(x, y, turn):
    import shapely
    from shapely import affinity

    return affinity.translate(
        affinity.rotate(shapely.box(-LONG / 2, -SPAN / 2, LONG / 2, SPAN / 2), turn, origin=(0, 0), use_radians=True),
        x,
        y,
    )


def berths(bridges, walls, ground):
    """A plane at a jet bridge: its nose points along the bridge to the hall, and its front left door is where the bridge ends."""
    import shapely

    out = []
    taken = []
    tubes = [shapely.LineString([b[:2], b[2:4]]).buffer(HOLD) for b in bridges]
    for k, (x0, y0, x1, y1, *_) in enumerate(bridges):
        d = np.array([x1 - x0, y1 - y0], float)
        d /= np.hypot(*d)
        nose = -d
        left = np.array([-nose[1], nose[0]])
        p = np.array([x1, y1]) + d * CAB - nose * DOOR[0] - left * DOOR[1]
        turn = math.atan2(nose[1], nose[0])
        body = bodied(*p, turn)
        if (
            body.intersects(walls)
            or not ground.contains(shapely.Point(p))
            or any(body.distance(o) < GAP for o in taken)
            or any(body.intersects(t) for n, t in enumerate(tubes) if n != k)
        ):
            continue
        taken.append(body)
        out.append((*map(float, p), turn))
    return out


def stands(gates, walls, ground, taken=()):
    """A plane stands with its nose to the gate, square to the wall, clear of the halls and of its neighbours, on the apron. The walls come without their jet bridges."""
    import shapely

    out = []
    taken = [bodied(*t) for t in taken]
    for p in gates:
        gate = shapely.Point(p)
        rim = min(shapely.get_parts(walls.boundary), key=gate.distance)
        s = rim.project(gate)
        if rim.distance(gate) > 30:
            continue
        a, b = (np.array(rim.interpolate((s + k) % rim.length).coords[0]) for k in (-9, 9))
        t = (b - a) / max(np.hypot(*(b - a)), 1e-6)
        for way in (np.array([t[1], -t[0]]), np.array([-t[1], t[0]])):
            q = np.array(rim.interpolate(s).coords[0]) + way * (LONG / 2 + 7)
            turn = math.atan2(-way[1], -way[0])
            body = bodied(*q, turn)
            if (
                body.intersects(walls)
                or not ground.contains(shapely.Point(q))
                or any(body.distance(o) < GAP for o in taken)
            ):
                continue
            taken.append(body)
            out.append((*map(float, q), turn))
            break
    return out


def path(P, G, a, b):
    from scipy.sparse.csgraph import dijkstra

    d, before = dijkstra(G, directed=False, indices=a, return_predecessors=True)
    if not np.isfinite(d[b]):
        return None
    out = [b]
    while out[-1] != a:
        out.append(before[out[-1]])
    return P[out[::-1]]


def nearest(P, p):
    return int(np.hypot(*(P - p).T).argmin())


def routes(P, G, places, runways):
    """For every direction of the long runways and every place: the way in from the first exit that is far enough, and the way out to the threshold."""
    out = []
    for k, r in enumerate(runways):
        for side, (a, u, n) in enumerate(ends(r)):
            along = (P - a) @ u
            off = np.abs((P - a) @ np.array([-u[1], u[0]]))
            on = np.flatnonzero((off < 3) & (along > -20) & (along < n + 20))
            if not len(on):
                continue
            start = on[np.argmin(along[on])]
            late = on[along[on] > EXIT]
            if not len(late):
                continue
            leave = late[np.argmin(along[late])]
            ways = []
            for x, y, turn in places:
                door = nearest(P, (x, y))
                into = path(P, G, leave, door)
                away = path(P, G, door, start)
                if into is None or away is None:
                    ways.append(None)
                    continue
                ways.append([np.vstack([into, [x, y]]), np.vstack([[x, y], away])])
            out.append({"a": a, "u": u, "long": n, "leave": float(along[leave]), "ways": ways})
    return out


def build():
    import shapely

    from squares import shapes

    R, G = shapes("infrastructure", "subtype", "class")
    far = lambda g: math.hypot(g.centroid.x - AT[0], g.centroid.y - AT[1])
    mine = [(r["class"], g) for r, g in zip(R, G) if r["subtype"] == "airport" and far(g) < NEAR]
    line = lambda *k: [np.asarray(g.coords)[:, :2] for c, g in mine if c in k and g.geom_type == "LineString"]
    runways = sorted(
        (w for w in line("runway") if np.hypot(*(w[-1] - w[0])) > 2000), key=lambda w: -np.hypot(*(w[-1] - w[0]))
    )
    gates = [(g.x, g.y) for c, g in mine if c == "airport_gate"]
    ground = shapely.union_all([g for c, g in mine if c == "apron"])
    B, W = shapes("building", "subtype", "class")
    walls = [g for g in W if far(g) < 1200 and g.area > 150]
    hall = shapely.union_all(
        [
            max(
                (g for g in walls),
                key=lambda g: g.area if math.hypot(g.centroid.x - 2200, g.centroid.y + 10952) < 60 else 0,
            )
        ]
    )
    bare = shapely.union_all([g.buffer(-7, join_style="mitre").buffer(7, join_style="mitre") for g in walls])
    bridges = json.loads(BRIDGES.read_text())["bridges"]
    at = berths(bridges, bare, ground)
    tubes = [shapely.LineString([b[:2], b[2:4]]).buffer(HOLD) for b in bridges]
    places = at + stands(
        [g for g in gates if min(t.distance(shapely.Point(g)) for t in tubes) > 45],
        shapely.union_all([bare, *tubes]),
        ground,
        at,
    )
    P, N = network(line("taxiway", "taxilane") + runways)
    all_ = routes(P, N, places, runways)
    use = [k for k in range(len(places)) if all(r["ways"][k] for r in all_)]
    middle = sorted(use, key=lambda k: math.hypot(places[k][0] - hall.centroid.x, places[k][1] - hall.centroid.y))[
        :SEATS
    ]
    flat = lambda p: np.round(np.asarray(shapely.simplify(shapely.linestrings(p), 0.4).coords), 1).ravel().tolist()
    return {
        "runways": [[*np.round([*r["a"], *r["u"] * r["long"]], 1).tolist(), round(r["leave"], 1)] for r in all_],
        "seats": [[round(places[k][0], 1), round(places[k][1], 1), round(places[k][2], 3)] for k in middle],
        "parked": [[round(x, 1), round(y, 1), round(t, 3)] for k, (x, y, t) in enumerate(places) if k not in middle],
        "ways": [[[flat(w) for w in r["ways"][k]] for k in middle] for r in all_],
    }


def cleared(a, half):
    """The map of the trees without the runways, taxiways and aprons: no garden grows where planes roll."""
    import cv2
    import shapely

    from squares import shapes

    R, G = shapes("infrastructure", "subtype", "class")
    room = {"runway": 75, "taxiway": 30, "taxilane": 30, "apron": 15, "stopway": 40}
    step = 2 * half / len(a)
    a = a.copy()
    for r, g in zip(R, G):
        if r["subtype"] == "airport" and r["class"] in room:
            for p in shapely.get_parts(shapely.buffer(g, room[r["class"]])):
                cv2.fillPoly(
                    a,
                    [np.round((shapely.get_coordinates(p.exterior) + half) / step * 16 - 8).astype(np.int32)],
                    0,
                    cv2.LINE_8,
                    4,
                )
    return a


def clear():
    from PIL import Image

    d = json.loads((OUT / "index-5.json").read_text())
    half, name = d["canopy"]
    a = np.array(Image.open(OUT / f"{name}.webp"))[..., 0]
    b = cleared(a, half)
    f = OUT / "canopy-6.webp"
    Image.fromarray(np.dstack([b] * 3)).save(f, lossless=True, quality=100, method=6)
    (OUT / "index-6.json").write_text(json.dumps({**d, "canopy": [half, "canopy-6"]}, separators=(",", ":")))
    print(
        "trees cleared over",
        round(float((a != b).mean()) * (2 * half / 1000) ** 2, 1),
        "km2,",
        f.stat().st_size // 1000,
        "kB",
    )


if __name__ == "__main__":
    if "trees" in sys.argv:
        clear()
    d = build()
    f = OUT / "airport-2.json"
    f.write_text(json.dumps(d, separators=(",", ":")))
    print(
        f.stat().st_size, "bytes", len(d["runways"]), "directions", len(d["seats"]), "seats", len(d["parked"]), "parked"
    )
    print(d["runways"])
    print(d["seats"])
    print(d["parked"])
    print(
        [
            [round(sum(math.hypot(w[i + 2] - w[i], w[i + 3] - w[i + 1]) for i in range(0, len(w) - 2, 2))) for w in s]
            for r in d["ways"]
            for s in r
        ]
    )
