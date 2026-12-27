"""Which buildings have something to sell or to visit behind their ground floor, once: from Overture's buildings, places, land use and roads. All others are homes to src/houses/uses.ts. Run: uv run --no-project --offline --python 3.13 --with osmium --with rasterio --with scipy --with opencv-python-headless --with shapely --with pyproj --with pillow==13.0.0 --with numpy python src/houses/uses.py <grow folder> <new file>"""

import collections
import json
import pathlib
import re
import sys

GROW, OUT = sys.argv[1:3]
sys.path.insert(0, GROW)
import land
import shapely

import shops

HOMES = {"detached", "house", "terrace", "semidetached_house", "garage", "shed", "bungalow", "garages"}
FLATS = {"apartments", "residential", "dormitory"}
SHELL = {"roof", "shelter", "outbuilding", "greenhouse", "stable"}
OFFICE = {
    "services_and_business",
    "health_care",
    "community_and_government",
    "education",
    "cultural_and_historic",
    "arts_and_entertainment",
    "sports_and_recreation",
    "travel_and_transportation",
}
NONE = {
    "atm",
    "home_service",
    "condominium",
    "apartment",
    "real_estate_service",
    "event_or_party_service",
    "park",
    "dog_park",
    "parking",
    "historic_site",
    "monument",
    "bus_stop",
    "mover",
    "caterer",
    "food_truck",
    "ev_charging_station",
    "shipping_or_delivery_service",
    "neighborhood",
    "bridge",
}
BUSY = {"primary", "secondary", "tertiary"}
SURE, LARGE, BESIDE, ROAD, ROUND, MANY = 0.6, 420, 3, 20, 40, 3
rows, T, R, RT, *_ = land.world()
C = land.HERE / "cache"
ov = lambda n: json.loads((C / f"ov_{n}.geojson").read_text())["features"]


def ground(kinds):
    out = []
    for e in ov("land_use"):
        g = e["geometry"]
        if e["properties"].get("class") in kinds:
            out += [
                shapely.Polygon(land.local(c[0])).buffer(0)
                for c in (
                    [g["coordinates"]]
                    if g["type"] == "Polygon"
                    else g["coordinates"]
                    if g["type"] == "MultiPolygon"
                    else []
                )
            ]
    u = shapely.unary_union(out)
    shapely.prepare(u)
    return u


trade = ground({"commercial", "retail"})
places = ov("place")
xy = land.local([e["geometry"]["coordinates"] for e in places])
shop, work, spots = collections.defaultdict(list), set(), []
for e, (x, y) in zip(places, xy):
    p = e["properties"]
    h = (p.get("taxonomy") or {}).get("hierarchy") or [""]
    b = p.get("basic_category") or ""
    at = shapely.Point(x, y)
    told = (p.get("addresses") or [{}])[0].get("freeform") or ""
    if (p.get("confidence") or 0) < SURE or p.get("operating_status") == "permanently_closed" or b in NONE:
        continue
    front = h[0] in shops.OPEN or "/".join(h[:2]) in shops.ALSO or b in shops.BASIC
    up = re.search(r"#\s*\d{3,}|(?:suite|unit|apt|ste)\.?\s*\d{3,}", told, re.I)
    near = sorted((rows[k][1].distance(at), int(k)) for k in T.query(at, predicate="dwithin", distance=BESIDE))
    if front and not up:
        spots.append((x, y))
    if not near:
        continue
    if front and not up:
        shop[near[0][1]].append((x, y))
    elif h[0] in OFFICE:
        work.add(near[0][1])
for ax, ay, bx, by, *_ in shops.shops():
    m = shapely.Point((ax + bx) / 2, (ay + by) / 2)
    near = sorted((rows[k][1].distance(m), int(k)) for k in T.query(m, predicate="dwithin", distance=1.5))
    if near:
        shop[near[0][1]].append(((ax + bx) / 2, (ay + by) / 2))
S = shapely.STRtree(shapely.points(spots))
why = collections.Counter()
open_ = set()
doors = {}
for k, (own, g, t) in enumerate(rows):
    c = t.get("class")
    if c in HOMES or c in FLATS:
        if c in FLATS and k in shop:  # shops below flats, each at the wall that is nearest to where the data has it
            line = g.exterior
            doors.setdefault(own, []).extend(
                round(v, 1) for x, y in shop[k] for v in line.interpolate(line.project(shapely.Point(x, y))).coords[0]
            )
            why["flats with shops"] += 1
        continue
    if c in SHELL:
        why["roofs and sheds: no use"] += 1
        continue
    if c:
        by = "class"
    elif k in shop:
        by = "a shop in it"
    elif trade.contains(g.representative_point()):
        by = "commercial land"
    elif k in work and g.area >= LARGE:
        by = "an office in a large house"
    elif len(S.query(g, predicate="dwithin", distance=ROUND)) >= MANY and any(
        R[q][1]["highway"] in BUSY for q in RT.query(g, predicate="dwithin", distance=ROAD)
    ):
        by = "unknown, on a shopping street"
    else:
        why["unknown: a home"] += 1
        continue
    why[by] += 1
    open_.add(own)
out = pathlib.Path(OUT)
assert not out.exists(), f"{out} is there already: take a new name"
out.write_text(
    '{\n  "why": "Written by src/houses/uses.py from Overture. `open`: buildings that are no homes, by their class, by a shop in them, by commercial ground, by an office in a large house, or by standing among shops on a busy street. `shops`: x and y of each shop at the walls of a house of flats. A building that is not in here is a home.",\n  "open": '
    + json.dumps(sorted(open_), separators=(",", ":"))
    + ',\n  "shops": '
    + json.dumps(dict(sorted(doors.items())), separators=(",", ":"))
    + "\n}\n"
)
print(len(rows), dict(why), len(open_), "open", out.stat().st_size // 1000, "KB")
