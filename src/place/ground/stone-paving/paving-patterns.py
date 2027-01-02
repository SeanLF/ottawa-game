"""Writes paving-patterns.json from the map: python paving-patterns.py <folder of the city builder>. Districts are boxes along the street grid, squares and public buildings come from the map."""

import json
import math
import pathlib
import sys

builder = pathlib.Path(sys.argv[1])
sys.path.insert(0, str(builder))
import numpy as np
import shapely

GRID, FAR = 30, 3400
c, s = math.cos(math.radians(GRID)), math.sin(math.radians(GRID))
box = lambda u0, v0, u1, v1: shapely.Polygon(
    [(u * c - v * s, u * s + v * c) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
)
DISTRICTS = [
    ("Lowertown and the ByWard Market", "cobbles", box(478, 352, 2120, 1720)),
    ("Sandy Hill", "basket", box(1012, -960, 2080, 300)),
    ("The Glebe", "herringbone", box(-1620, -2820, 60, -1412)),
]
PUBLIC = [
    "Centre Block",
    "Library of Parliament",
    "East Block",
    "West Block",
    "Confederation Building",
    "Supreme Court of Canada",
    "Library and Archives Canada",
    "Ottawa City Hall / Hôtel de ville d'Ottawa",
    "Ottawa City Hall Heritage Building",
    "Ottawa Court House",
    "National Arts Centre",
    "Senate of Canada Building",
    "Fairmont Château Laurier",
    "National Gallery of Canada",
    "Notre-Dame Cathedral Basilica",
    "Canadian War Museum",
    "Victoria Memorial Museum Building",
    "Royal Canadian Mint",
    "Tabaret Hall",
    "Aberdeen Pavilion",
    "St. Patrick's Basilica",
    "Christ Church Cathedral",
    "Byward Market Building",
]
buildings, ways, _ = json.loads((builder / "cache/world4.json").read_text())


def outline(ring):
    ring = ring if isinstance(ring[0][0], (int, float)) else ring[0]
    return shapely.Polygon([p[:2] for p in ring]).buffer(0) if len(ring) > 3 else shapely.Polygon()


squares = [
    shapely.Polygon([p[:2] for p in line]).buffer(0).buffer(1.5)
    for line, t in ways
    if t["highway"] == "pedestrian" and len(line) > 3 and line[0][:2] == line[-1][:2]
]
squares = [q for q in squares if q.area > 300 and np.hypot(*q.centroid.coords[0]) < FAR]
fronts = [outline(ring).buffer(16, join_style="mitre") for _, ring, t in buildings if t.get("name") in PUBLIC]
found = {t.get("name") for _, _, t in buildings} & set(PUBLIC)
assert len(found) == len(PUBLIC), set(PUBLIC) - found
parts = lambda shape: [q for q in getattr(shape, "geoms", [shape]) if q.area > 60]
ring = lambda q: [[round(x), round(y)] for x, y in q.simplify(1.2).exterior.coords[:-1]]
out = [{"name": name, "pattern": pattern, "ring": ring(shape)} for name, pattern, shape in DISTRICTS]
out += [
    {"name": "Before public buildings", "pattern": "flags", "ring": ring(q)} for q in parts(shapely.union_all(fronts))
]
out += [{"name": "Square", "pattern": "fans", "ring": ring(q)} for q in parts(shapely.union_all(squares))]
(pathlib.Path(__file__).parent / "paving-patterns.json").write_text(
    json.dumps({"turn": GRID, "base": "setts", "zones": out}, ensure_ascii=False, separators=(",", ":")).replace(
        '{"name"', '\n{"name"'
    )
    + "\n"
)
print(len(out), "zones")
