import collections
import functools
import json
import pickle

import numpy as np
import shapely
import shapely.affinity

from land import CELL, HERE, local

FILE = HERE / "cache/st1_yards.pkl"
SLABS = {"concrete", "paving_stones", "sett", "concrete:plates", "concrete:lanes", "bricks", "cobblestone"}
LOOSE = {"gravel", "unpaved", "dirt", "ground", "grass", "fine_gravel", "compacted"}
USUAL = {"driveway": 3.4, "drive-through": 3.4, "parking_aisle": 5.0}
ISLE = 0.9


def wanted(t):
    try:
        deep = float(t.get("layer", 0)) < 0
    except ValueError:
        deep = False
    return (
        t.get("highway") == "service"
        and t.get("service") in USUAL
        and not deep
        and all(t.get(k) in (None, "no") for k in ("tunnel", "covered", "indoor", "bridge"))
        and t.get("location") != "underground"
        and t.get("surface") not in LOOSE
    )


def broad(t):
    try:
        return float(np.clip(float(t["width"].replace(" m", "")), 2.4, 8.0))
    except (KeyError, ValueError):
        return USUAL[t["service"]]


def split(ways, road, walk, houses):
    out = []
    for slabs in (False, True):
        s = [l.buffer(broad(t) / 2, cap_style="square") for l, t in ways if (t.get("surface") in SLABS) == slabs]
        s = shapely.union_all(s).buffer(1.2).buffer(-1.2) if s else shapely.Polygon()
        out.append(s.difference(houses.buffer(0.05)).difference(road).difference(walk).buffer(-0.15).buffer(0.15))
    out[1] = out[1].difference(out[0])
    return out


def lots():
    from land import rings

    out = []
    for e in json.loads((HERE / "cache/ov_infrastructure.geojson").read_text())["features"]:
        p = e["properties"]
        t = dict(p.get("source_tags") or [])
        if (
            p.get("class") == "parking"
            and e["geometry"]["type"] != "Point"
            and t.get("parking") not in ("multi-storey", "underground", "rooftop")
            and t.get("surface") not in LOOSE
        ):
            out += [
                shapely.make_valid(shapely.Polygon(local(r[0]), [local(h) for h in r[1:]]))
                for r in rings(e["geometry"])
            ]
    return out


def built(area):
    from land import world

    H, HT, *_ = world()
    ways = []
    for e in json.loads((HERE / "cache/osm_inner.json").read_text())["elements"]:
        g = [(p["lon"], p["lat"]) for p in e.get("geometry") or [] if p]
        if wanted(e.get("tags", {})) and len(g) > 1:
            ways.append((shapely.LineString(local(g)), e["tags"]))
    cells = collections.defaultdict(list)
    full = np.zeros(3)
    out = {}
    P = lots()
    T = shapely.STRtree(P)
    [
        cells[int(i), int(j)]
        for q in P
        for i in range(int(q.bounds[0] // CELL), int(q.bounds[2] // CELL) + 1)
        for j in range(int(q.bounds[1] // CELL), int(q.bounds[3] // CELL) + 1)
    ]
    for w in ways:
        x0, y0, x1, y1 = np.floor(np.array(w[0].buffer(5).bounds) / CELL).astype(int)
        for i in range(x0, x1 + 1):
            for j in range(y0, y1 + 1):
                cells[i, j].append(w)
    for (i, j), w in cells.items():
        b = shapely.box(i * CELL - 8, j * CELL - 8, (i + 1) * CELL + 8, (j + 1) * CELL + 8)
        homes = shapely.union_all([H[k][1] for k in HT.query(b, predicate="intersects")])
        a, s = (g.intersection(b) for g in split(w, area(i, j, 1), area(i, j, 2), homes))
        p = (
            shapely.union_all([P[k] for k in T.query(b, predicate="intersects")])
            .intersection(b)
            .difference(shapely.union_all([homes.buffer(0.05), area(i, j, 1), area(i, j, 2), a, s]))
            .buffer(-0.15)
            .buffer(0.15)
        )
        g = (a, s, p)
        if sum(q.area for q in g) > 1:
            out[i, j] = tuple(shapely.to_wkb(q) for q in g)
            full += [q.intersection(shapely.box(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL)).area for q in g]
    FILE.write_bytes(pickle.dumps(out))
    return (
        len(ways),
        "ways",
        len(P),
        "car parks",
        len(out),
        "blocks; m2 of asphalt, slabs, car park",
        *full.round().astype(int).tolist(),
    )


@functools.lru_cache(1)
def kept():
    return pickle.loads(FILE.read_bytes()) if FILE.exists() else {}


@functools.lru_cache(1)
def plazas():
    return [shapely.Polygon(p["ring"]) for p in json.loads((HERE / "plazas.json").read_text())]


def add(i, j, k, shape):
    got = kept().get((i, j))
    if k == 2:
        shape = shapely.union_all(
            [
                shape,
                *(
                    p.intersection(shapely.box(i * CELL - 16, j * CELL - 16, (i + 1) * CELL + 16, (j + 1) * CELL + 16))
                    for p in plazas()
                ),
            ]
        )
    if not got or k not in (1, 2):
        return shape
    return shapely.union_all([shape, *(shapely.from_wkb(got[n]) for n in ((0, 2) if k == 1 else (1,)))])


def rooted(trees, i, j, turn=0.0):
    got = kept().get((i, j))
    if not got or not trees:
        return trees, []
    a, s, p = (shapely.from_wkb(g) for g in got)
    at = shapely.points(np.array([t[:2] for t in trees], float))
    real = np.array([t[5] == 0 for t in trees])
    gone = real & shapely.contains(shapely.union(a, s), at)
    isle = real & ~gone & shapely.contains(p, at)
    return [t for t, g in zip(trees, gone) if not g], [
        shapely.affinity.rotate(shapely.box(q.x - ISLE, q.y - ISLE, q.x + ISLE, q.y + ISLE), turn, use_radians=True)
        for q in at[isle]
    ]
