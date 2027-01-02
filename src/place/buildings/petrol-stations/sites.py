"""Where each kind of special place stands and what lies around it, once: the places from OpenStreetMap and Overture, the houses the game builds, its roads and sidewalks. Run: uv run --no-project --offline --python 3.13 --with osmium --with rasterio --with scipy --with opencv-python-headless --with shapely --with pyproj --with pillow==13.0.0 --with numpy --with pyarrow python src/place/buildings/petrol-stations/sites.py <grow folder> <new file>"""

import json
import pathlib
import sys

GROW, OUT = sys.argv[1:3]
sys.path.insert(0, GROW)
import numpy as np
import osmium
import pyarrow.parquet as pq
import shapely

import land
import roads

KINDS = json.loads(pathlib.Path(__file__).with_name("kinds.json").read_text())
HALF = {"motorway": 8, "trunk": 8, "primary": 9, "secondary": 8, "tertiary": 7, "residential": 5.5, "unclassified": 5.5}


def table(kind, columns):
    return pq.read_table(land.HERE / f"cache/region/{kind}.parquet", columns=columns).to_pylist()


def city(wkb):
    shape = shapely.from_wkb(wkb)
    return shapely.transform(shape, lambda c: np.array(land.local(c.tolist())))


def near_box(row, x, y, far):
    return row["x0"] < x + far and row["x1"] > x - far and row["y0"] < y + far and row["y1"] > y - far


HOUSES = table("building", ["sources", "id", "class", "subtype", "is_underground", "geometry", "x0", "y0", "x1", "y1"])
STREETS = table("segment", ["class", "subtype", "geometry", "x0", "y0", "x1", "y1"])


def houses_near(x, y, far):
    out = []
    for b in HOUSES:
        if b["is_underground"] or not near_box(b, x, y, far):
            continue
        for q in shapely.get_parts(city(b["geometry"])):
            if q.geom_type == "Polygon":
                out.append((land.number({"id": b["id"], "properties": b}), q, b["class"] or b["subtype"]))
    return out


def built(x, y):
    return (land.HERE / f"cache/t35_{int(x // land.CELL)}_{int(y // land.CELL)}.json").exists()


def mapped(match):
    key, value = match["osm"]
    found = []

    class Read(osmium.SimpleHandler):
        def node(self, n):
            if n.tags.get(key) == value:
                found.append(land.local([(n.location.lon, n.location.lat)])[0])

        def way(self, w):
            if w.tags.get(key) == value:
                at = land.local([(n.lon, n.lat) for n in w.nodes])
                found.append(list(shapely.Polygon(at).centroid.coords[0]) if len(at) > 2 else at[0])

    Read().apply_file(str(land.HERE / "cache/region/ottawa.osm.pbf"), locations=True)
    return found


def listed(match):
    places = table("place", ["basic_category", "confidence", "x0", "y0"])
    return [
        [p["x0"], p["y0"]]
        for p in places
        if p["basic_category"] in match["overture"] and p["confidence"] >= match["sure"]
    ]


def spots(match):
    out = []
    for x, y in mapped(match) + listed(match):
        if built(x, y) and all(np.hypot(x - a, y - b) > match["merge"] for a, b in out):
            out.append((float(x), float(y)))
    return out


def ring(line):
    return [[round(float(x), 1), round(float(y), 1)] for x, y in line.coords[:-1]]


def parts(shape):
    return [
        [ring(q.exterior), *(ring(h) for h in q.interiors)]
        for q in shapely.get_parts(shape)
        if q.geom_type == "Polygon" and q.area > 1
    ]


def paved(around):
    x0, y0, x1, y1 = (int(v // land.CELL) for v in around.bounds)
    got = []
    for i in range(x0, x1 + 1):
        for j in range(y0, y1 + 1):
            cell = shapely.box(i * land.CELL, j * land.CELL, (i + 1) * land.CELL, (j + 1) * land.CELL)
            got += [roads.area(i, j, k).intersection(cell) for k in (0, 2)]
    x, y = around.centroid.coords[0]
    got += [
        city(s["geometry"]).buffer(HALF[s["class"]], quad_segs=2)
        for s in STREETS
        if s["subtype"] == "road" and s["class"] in HALF and near_box(s, x, y, 100)
    ]
    return shapely.union_all(got).intersection(around).simplify(0.25)


def site(kind, match, x, y):
    at = shapely.Point(x, y)
    around = at.buffer(match["ground"])
    near = [h for h in houses_near(x, y, match["ground"]) if h[1].intersects(around)]
    roofs = [(own, g) for own, g, c in near if c == "roof" and g.distance(at) < match["roof"] and g.area > 30]
    taken = {own for own, _ in roofs}
    houses = [g for own, g, _ in near if own not in taken]
    shops = sorted(
        (g.distance(at), k) for k, g in enumerate(houses) if g.distance(at) < match["shop"] and 30 < g.area < 900
    )
    return {
        "kind": kind,
        "at": [round(x, 1), round(y, 1)],
        "roofs": [{"own": own, "ring": ring(g.exterior)} for own, g in roofs],
        "shop": ring(houses[shops[0][1]].exterior) if shops else None,
        "buildings": [ring(g.exterior) for g in houses],
        "paved": parts(paved(around)),
    }


out = pathlib.Path(OUT)
assert not out.exists(), f"{out} is there already: take a new name"
found = [site(kind, row["match"], x, y) for kind, row in KINDS.items() for x, y in spots(row["match"])]
out.write_text("[\n" + ",\n".join(json.dumps(s, separators=(",", ":")) for s in found) + "\n]\n")
print(len(found), "sites", sum(bool(s["roofs"]) for s in found), "with a roof", out.stat().st_size // 1000, "KB")
