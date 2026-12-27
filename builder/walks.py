import collections
import functools
import json

import numpy as np
import shapely
from land import CELL, HERE, local
from scipy.spatial import cKDTree

import under

FILE = HERE / "cache/st1_walks34.json"
KIND = {"sidewalk": 0, "path": 0, "crossing": 0, "steps": 0, "link": 0, "plaza": 1, "cycleway": 2}
STREET = {"residential", "tertiary", "secondary", "primary", "unclassified", "living_street"}
PULL = {
    "restaurant": 1.4,
    "casual_eatery": 1.4,
    "cafe": 1.4,
    "coffee_shop": 1.4,
    "bar": 1.2,
    "hotel": 2,
    "museum": 8,
    "historic_site": 4,
    "park": 2,
    "shopping": 6,
    "shopping_mall": 10,
    "department_store": 4,
    "food_and_beverage_store": 1.6,
    "fashion_and_apparel_store": 1.2,
    "college_university": 2,
    "theatre_or_performing_arts_venue": 3,
    "library": 3,
    "train_station": 14,
    "bus_station": 8,
    "transit_station": 14,
}


def pull():
    at, w = [], []
    for f in json.loads((HERE / "cache/ov_place.geojson").read_text())["features"]:
        q = f["properties"]
        if (q.get("confidence") or 0) >= 0.55:
            at.append(local([f["geometry"]["coordinates"]])[0])
            w.append(PULL.get(q.get("basic_category"), 0.6))
    return cKDTree(np.array(at)), np.array(w)


def beside(line, edge=0.45):
    import roads

    q = shapely.LineString(line)
    s = np.unique(np.r_[np.arange(0, q.length, 4.0), q.length])
    p = shapely.get_coordinates(shapely.line_interpolate_point(q, s))
    out = p.copy()
    cell = np.floor(p / CELL).astype(int)
    moved = 0
    for c in np.unique(cell, axis=0):
        road, pave = roads.area(*map(int, c), 1), roads.area(*map(int, c), 2)
        k = np.flatnonzero((cell == c).all(1))
        wrong = k[shapely.contains_xy(road, p[k, 0], p[k, 1])]
        if not len(wrong) or pave.is_empty:
            continue
        room = pave.buffer(-edge)
        if room.is_empty:
            continue
        a, b = (
            shapely.get_coordinates(shapely.shortest_line(shapely.points(p[wrong]), room))
            .reshape(-1, 2, 2)
            .transpose(1, 0, 2)
        )
        ok = np.hypot(*(b - a).T) < 4.0
        out[wrong[ok]] = b[ok]
        moved += int(ok.sum())
    out[[0, -1]] = p[[0, -1]]
    return (
        shapely.get_coordinates(shapely.simplify(shapely.LineString(out), 0.15)) if moved else np.asarray(line)
    ), moved


def built():
    S = json.loads((HERE / "cache/streets.json").read_text())
    T, w = pull()
    ids = {}
    out = []
    seen = collections.Counter()

    def crowd(l):
        p = shapely.get_coordinates(shapely.line_interpolate_point(l, np.arange(0, l.length + 1, 20.0)))
        return round(float(np.mean([w[k].sum() for k in T.query_ball_point(p, 45)])), 1)

    def add(kind, a, b, xy):
        l = shapely.LineString(xy)
        if l.length >= 0.5:
            out.append(
                [
                    kind,
                    ids.setdefault(a, len(ids)),
                    ids.setdefault(b, len(ids)),
                    crowd(l),
                    *[round(float(v), 1) for v in np.asarray(xy).ravel()],
                ]
            )

    for q in S["walks"]:
        if (q["indoor"] or q["level"] < 0) and not under.leads(q["osm"]) or len(q["line"]) < 2:
            continue
        xy = q["line"]
        if q["kind"] == "sidewalk" and not q["level"]:
            xy, n = beside(xy)
            seen["points moved off the road"] += n
        seen[q["kind"]] += 1
        add(KIND[q["kind"]], ("osm", q["from"]), ("osm", q["to"]), xy)
    edges = S["edges"].values() if isinstance(S["edges"], dict) else S["edges"]
    for e in edges:
        if e["class"] in STREET and e.get("place", "ground") == "ground":
            seen["street"] += 1
            add(3, ("net", e["from"]), ("net", e["to"]), e["line"])
    return out, seen, len(ids)


@functools.lru_cache(1)
def walks():
    b = FILE.read_bytes()
    return b, None, None


if __name__ == "__main__":
    v, seen, n = built()
    FILE.write_text(json.dumps(v, separators=(",", ":")))
    print(len(v), "ways", n, "places", round(FILE.stat().st_size / 1e6, 2), "MB", dict(seen))
    d = collections.Counter(k for x in v if x[0] < 3 for k in x[1:3])
    print("dead ends on foot", sum(c == 1 for c in d.values()), "of", len(d))
