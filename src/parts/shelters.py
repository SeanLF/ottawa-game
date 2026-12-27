"""Every building of the map that is a shelter, as one row each for shelters.mjs: a glass shelter at a stop, or a roof on posts in a park.
Data: OpenStreetMap contributors (ODbL). usage: python shelters.py <grow folder> <shelters.json>"""

import base64
import json
import math
import pathlib
import sys

import numpy as np
import osmium
import shapely

GROW = pathlib.Path(sys.argv[1])
sys.path.insert(0, str(GROW))
from land import local

HALF = 3200
HOUSES = {"cabin", "garage", "garages", "shed", "train_station", "civic", "house"}
WAYS = {
    "motorway",
    "trunk",
    "primary",
    "secondary",
    "tertiary",
    "unclassified",
    "residential",
    "busway",
    "service",
    "living_street",
}
rows, lines = [], []


class Read(osmium.SimpleHandler):
    def way(self, w):
        t = dict(w.tags)
        b = t.get("building")
        stop = t.get("shelter_type") == "public_transport"
        shelter = (
            b
            and b not in HOUSES
            and (
                t.get("amenity") == "shelter"
                or b == "shelter"
                or stop
                or (b == "roof" and t.get("public_transport") == "platform")
            )
        )
        track = t.get("railway") in ("light_rail", "rail", "subway") or t.get("highway") in WAYS
        if not shelter and not track:
            return
        try:
            at = [(n.lon, n.lat) for n in w.nodes]
        except osmium.InvalidLocationError:
            return
        if len(at) < 2:
            return
        if shelter and len(at) > 3:
            rows.append((w.id, at, t, stop))
        elif track:
            lines.append((at, t))


Read().apply_file(str(GROW / "cache/region/ottawa.osm.pbf"), locations=True)
lines = [(shapely.LineString(local(a)), t) for a, t in lines]
T = shapely.STRtree([l for l, _ in lines])


def ground(x, y):
    i, j = math.floor(x / 128), math.floor(y / 128)
    g = np.frombuffer(
        base64.b64decode(json.loads((GROW / f"cache/t35_{i}_{j}.json").read_text())["ground"]), "<f4"
    ).reshape(65, 65)
    u, v = (x - i * 128) / 2, (y - j * 128) / 2
    a, b = min(63, int(u)), min(63, int(v))
    u -= a
    v -= b
    return float((g[b, a] * (1 - u) + g[b, a + 1] * u) * (1 - v) + (g[b + 1, a] * (1 - u) + g[b + 1, a + 1] * u) * v)


out = []
for i, at, t, stop in rows:
    p = shapely.affinity.translate(shapely.Polygon(local(at)).buffer(0), -0.5, 0)
    if p.is_empty or p.geom_type != "Polygon" or max(abs(p.centroid.x), abs(p.centroid.y)) > HALF:
        continue
    p = shapely.geometry.polygon.orient(p.simplify(0.08))
    box = np.array(p.minimum_rotated_rectangle.exterior.coords)[:4]
    sides = [box[1] - box[0], box[2] - box[1]]
    k = int(np.hypot(*sides[1]) > np.hypot(*sides[0]))
    long, wide = np.hypot(*sides[k]), np.hypot(*sides[1 - k])
    m = box.mean(0)
    turn = math.degrees(math.atan2(sides[k][1], sides[k][0]))
    glass = wide < 3.4 or (stop and wide < 6)
    if glass:
        near = min((lines[q] for q in T.query(p.buffer(45))), key=lambda l: l[0].distance(p), default=None)
        if near:
            q = near[0].interpolate(near[0].project(p.centroid))
            n = (-math.sin(math.radians(turn)), math.cos(math.radians(turn)))
            if (q.x - 0.5 - m[0]) * n[0] + (q.y - m[1]) * n[1] < 0:
                turn += 180
    out.append(
        {
            "own": i,
            "kind": "glass" if glass else "roof",
            "name": t.get("name"),
            "at": [round(float(m[0]), 2), round(float(m[1]), 2)],
            "z": round(ground(*m), 2),
            "turn": round(turn % 360, 1),
            "long": round(float(long), 2),
            "wide": round(float(wide), 2),
            "ring": [[round(x, 2), round(y, 2)] for x, y in list(p.exterior.coords)[:-1]],
        }
    )
out.sort(key=lambda r: math.hypot(*r["at"]))
pathlib.Path(sys.argv[2]).write_text(
    "[\n" + ",\n".join("  " + json.dumps(r, separators=(",", ":")) for r in out) + "\n]\n"
)
print(len(out), "shelters,", sum(r["kind"] == "glass" for r in out), "of glass")
