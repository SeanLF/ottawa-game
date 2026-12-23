"""Turns gen/landmarks.json and the campuses into site/data/landmarks.json; --clear-city also frees their ground."""

import argparse
import base64
import gzip
import json
import math
import re
from itertools import pairwise
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import LineString, Polygon, box
from shapely.ops import polygonize, split, unary_union

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "data" / "landmarks.json"
CITY = ROOT / "site" / "data" / "city.json"
LOT = np.dtype(
    [("x", "<u2"), ("z", "<u2"), ("l", "u1"), ("d", "u1"), ("a", "<u2")]
    + [("floors", "u1"), ("fabric", "u1"), ("ground", "u1"), ("seed", "u1"), ("block", "<u2")]
)
TREE = np.dtype([("x", "<u2"), ("z", "<u2"), ("type", "u1"), ("scale", "u1")])
METRES_X = math.cos(math.radians(45.42)) * 111320
METRES_Z = 111132
STEP = 0.5
YARD = 14
PITCH = {
    "chateau": (1.55, 6.5),
    "hip": (0.62, 40),
    "low": (0.3, 40),
    "glass": (0.35, 40),
}
SHAPE_ONLY = {"peace-tower", "library", "war-memorial", "spider"}


def project(points):
    return [((p["lon"] + 75.6990) * METRES_X, (45.4248 - p["lat"]) * METRES_Z) for p in points]


def largest(shape):
    return max((g for g in getattr(shape, "geoms", [shape]) if g.geom_type == "Polygon"), key=lambda g: g.area)


def polygons(shape):
    return [g for g in getattr(shape, "geoms", [shape]) if g.geom_type == "Polygon" and g.area > 0.5]


def read_osm():
    found = {}
    for name in ("heritage", "oldbuild"):
        for element in json.loads((ROOT / "data" / f"{name}.json").read_text())["elements"]:
            found.setdefault((element["type"], element["id"]), element)
    return found


def outline(element):
    if element["type"] == "way":
        points = project(element.get("geometry") or [])
        return shapely.make_valid(Polygon(points)) if len(points) > 3 else Polygon()
    sides = {"outer": [], "inner": []}
    for member in element.get("members", []):
        if member.get("role") in sides and len(member.get("geometry") or []) > 1:
            sides[member["role"]].append(LineString(project(member["geometry"])))
    outer, inner = (unary_union(list(polygonize(unary_union(sides[k])))) for k in ("outer", "inner"))
    return outer.difference(inner)


def tidy(shape, tolerance):
    shape = largest(shapely.make_valid(largest(shape).simplify(tolerance)))
    return shapely.orient_polygons(Polygon(shape.exterior, [h for h in shape.interiors if Polygon(h).area > 25]))


class Frame:
    """Local metres: u to the right of the front, w out of the front."""

    def __init__(self, shape, bearing):
        points = list(shape.exterior.coords)
        edges = [(math.dist(a, b), math.atan2(b[1] - a[1], b[0] - a[0])) for a, b in pairwise(points)]

        def agreement(degree):
            return sum(length * max(0, math.cos(4 * (a - math.radians(degree)))) ** 9 for length, a in edges)

        axis = math.radians(max(range(90), key=agreement))
        front = (math.sin(math.radians(bearing)), -math.cos(math.radians(bearing)))
        turns = [axis + k * math.pi / 2 for k in range(4)]
        a = max(turns, key=lambda t: math.cos(t) * front[0] + math.sin(t) * front[1])
        self.fx, self.fz = math.cos(a), math.sin(a)
        self.x = self.z = 0.0
        u0, w0, u1, w1 = self.local(shape).bounds
        cu, cw = (u0 + u1) / 2, (w0 + w1) / 2
        self.x, self.z = cu * self.fz + cw * self.fx, -cu * self.fx + cw * self.fz
        self.half = ((u1 - u0) / 2, (w1 - w0) / 2)
        self.turn = math.atan2(self.fx, self.fz)

    def local(self, shape):
        def turn(p):
            x, z = p[:, 0] - self.x, p[:, 1] - self.z
            return np.column_stack([x * self.fz - z * self.fx, x * self.fx + z * self.fz])

        return shapely.transform(shape, turn)


class Mesh:
    def __init__(self, material):
        self.material, self.points, self.faces, self.known = material, [], [], {}

    def point(self, u, y, w):
        key = (round(u, 2), round(y, 2), round(w, 2))
        if key not in self.known:
            self.known[key] = len(self.points)
            self.points.append(key)
        return self.known[key]

    def face(self, *corners):
        ids = [self.point(*c) for c in corners]
        if len(set(ids)) == 3:
            self.faces.append(ids)

    def cap(self, shape, height):
        for piece in polygons(shape):
            for t in shapely.constrained_delaunay_triangles(piece).geoms:
                a, b, c = list(t.exterior.coords)[:3]
                if (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0:
                    b, c = c, b
                self.face(*((p[0], height(p), p[1]) for p in (a, b, c)))

    def upright(self, a, b, low, high):
        self.face((a[0], low, a[1]), (b[0], high(b), b[1]), (b[0], low, b[1]))
        self.face((a[0], low, a[1]), (a[0], high(a), a[1]), (b[0], high(b), b[1]))

    def packed(self):
        return {
            "material": self.material,
            "points": [v for p in self.points for v in p],
            "faces": [i for f in self.faces for i in f],
        }


def inset(shape, distance):
    return shape.buffer(-distance, join_style="mitre", mitre_limit=4) if distance else shape


def signature(shape):
    return len(polygons(shape)), shapely.get_num_coordinates(shape)


def stepped(shape, levels, mesh, deck=None):
    rings = [(inset(shape, d), h) for d, h in levels]
    for (outer, low), (inner, high) in pairwise(rings):
        if outer.is_empty:
            return
        edge = outer.boundary
        mesh.cap(
            outer.difference(inner),
            lambda p, e=edge, a=low, b=high: a if e.distance(shapely.Point(p)) < STEP / 5 else b,
        )
    crown, height = [ring for ring in rings if not ring[0].is_empty][-1]
    (deck if deck and crown.area > 80 else mesh).cap(crown, lambda p: height)


def pitched(shape, eaves, slope, limit, mesh, deck=None):
    kept, distance = [0.0], STEP
    while distance <= limit and not inset(shape, distance).is_empty:
        here, after = (signature(inset(shape, d)) for d in (distance, distance + STEP))
        before = signature(inset(shape, distance - STEP))
        if here != before or here != after or distance + STEP > limit:
            kept.append(distance)
        distance += STEP
    rise = slope if callable(slope) else lambda d: d * slope
    stepped(shape, [(d, eaves + rise(d)) for d in kept], mesh, deck)


def cut(shape, axis, at):
    pieces = polygons(shape)
    for c in at:
        line = LineString([(c, -999), (c, 999)] if axis == 0 else [(-999, c), (999, c)])
        pieces = [g for p in pieces for g in polygons(split(p, line))]
    return pieces


def folded(shape, eaves, axis, at, height, roof, gable, inner):
    """A roof whose height depends on one axis, with folds at the given places and walls under its open ends."""
    edge = shape.boundary
    for piece in cut(shape, axis, at):
        middle = piece.representative_point().coords[0][axis]

        def h(p, m=middle):
            return max(eaves, height(p[axis], m))

        roof.cap(piece, h)
        for a, b in pairwise(shapely.orient_polygons(piece).exterior.coords):
            if max(h(a), h(b)) < eaves + 0.05:
                continue
            if edge.distance(shapely.Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) < 0.02:
                gable.upright(a, b, eaves, h)
            elif inner:
                inner.upright(a, b, eaves, h)


def wall_line(shape, axis, middle):
    """How far from the ridge most of the long walls stand."""
    sides = {}
    for a, b in pairwise(shape.exterior.coords):
        run, off = abs(b[1 - axis] - a[1 - axis]), abs((a[axis] + b[axis]) / 2 - middle)
        if run > abs(b[axis] - a[axis]):
            sides[round(off)] = sides.get(round(off), 0) + run
    widest = max(sides)
    return max((k for k in sides if k > widest * 0.6), key=sides.get)


def ridge(shape, eaves, profile, meshes, axis=None):
    u0, w0, u1, w1 = shape.bounds
    axis = (0 if u1 - u0 < w1 - w0 else 1) if axis is None else axis
    low, high = (u0, u1) if axis == 0 else (w0, w1)
    middle = (low + high) / 2
    half = min((high - low) / 2, wall_line(shape, axis, middle) + 0.5)
    folds = sorted({round(middle + s * t * half, 3) for t, _ in profile[1:] for s in (-1, 1)})
    across, up = zip(*sorted(profile))
    folded(
        shape,
        eaves,
        axis,
        folds,
        lambda v, m: eaves + float(np.interp(abs(v - middle) / half, across, up)) * half,
        meshes["roof"],
        meshes["gable"],
        None,
    )


def saw(shape, eaves, meshes):
    w0, w1 = shape.bounds[1], shape.bounds[3]
    count = max(2, round((w1 - w0) / 9))
    pitch = (w1 - w0) / count
    folded(
        shape,
        eaves,
        1,
        [w0 + pitch * k for k in range(1, count)],
        lambda v, m: eaves + 3.6 * (1 - (v - w0 - math.floor((m - w0) / pitch) * pitch) / pitch),
        meshes["roof"],
        meshes["gable"],
        meshes["glass"],
    )


def cover(shape, eaves, kind, slant=(1, 0, 0)):
    """The roof of one body, as meshes by material."""
    meshes = {m: Mesh(m) for m in ("roof", "gable", "glass", "deck")}
    winged = shape.area < 0.8 * shape.convex_hull.area
    if kind in PITCH:
        slope, limit = PITCH[kind]
        pitched(shape, eaves, slope, limit, meshes["glass" if kind == "glass" else "roof"], meshes["deck"])
    elif kind == "mansard":
        stepped(shape, [(0, eaves), (1.5, eaves + 4.4)], meshes["roof"])
        meshes["roof"].faces = [f for f in meshes["roof"].faces if any(meshes["roof"].points[i][1] <= eaves for i in f)]
        pitched(inset(shape, 1.5), eaves + 4.4, 0.18, 6, meshes["deck"])
    elif kind == "barn" and winged:
        pitched(shape, eaves, lambda d: min(d, 3) * 1.4 + max(0, d - 3) * 0.55, 40, meshes["roof"])
    elif kind == "gable" and winged:
        pitched(shape, eaves, 0.75, 40, meshes["roof"])
    elif kind == "gable":
        ridge(shape, eaves, [(1, 0), (0, 0.85)], meshes)
    elif kind == "nave":
        ridge(shape, eaves, [(1, 0), (0, 1.15)], meshes, axis=0)
    elif kind == "barn":
        ridge(shape, eaves, [(1, 0), (0.62, 0.6), (0, 0.9)], meshes)
    elif kind == "barrel":
        arc = [(math.cos(t), 0.62 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 7)]
        ridge(shape, eaves, arc, meshes)
    elif kind == "saw":
        saw(shape, eaves, meshes)
    elif kind == "tilt":
        axis, low, high = slant
        a, b = shape.bounds[axis], shape.bounds[axis + 2]
        folded(
            shape,
            eaves,
            axis,
            [],
            lambda v, m: eaves + low + (high - low) * (v - a) / (b - a),
            meshes["roof"],
            meshes["gable"],
            None,
        )
    else:
        lip = 0.9 if eaves > 5 else 0.3
        stepped(shape, [(0, eaves), (0.45, eaves)], meshes["deck"])
        meshes["deck"] = Mesh("deck")
        inside = inset(shape, 0.45)
        rim = shape.difference(inside)
        meshes["roof"].cap(rim, lambda p: eaves)
        for body in polygons(inside):
            for ring in [body.exterior, *body.interiors]:
                for a, b in pairwise(ring.coords):
                    meshes["gable"].upright(b, a, eaves - lip, lambda p: eaves)
        meshes["deck"].cap(inside, lambda p: eaves - lip)
    return [m.packed() for m in meshes.values() if m.faces]


def flat_ring(ring):
    return [round(v, 2) for p in list(ring.coords)[:-1] for v in p]


def body(shape, base, eaves, kind, **more):
    slant = more.pop("slant", (1, 0, 0))
    return [
        {
            "rings": [flat_ring(r) for r in [g.exterior, *g.interiors]],
            "base": round(base, 2),
            "eaves": round(eaves, 2),
            "roof": kind,
            "slope": PITCH.get(kind, (2.93 if kind == "mansard" else 0, 0))[0],
            "meshes": cover(g, eaves, kind, slant),
            **more,
        }
        for g in polygons(shapely.orient_polygons(shape))
        if g.area > 4
    ]


def find_nave(shape):
    """The best long rectangle from front to back that fits inside a church."""
    u0, w0, u1, w1 = shape.bounds
    room, best = shape.buffer(0.8), (0, None)
    rows = np.arange(w0, w1 + 0.01, (w1 - w0) / 14)
    for width in np.arange(7, min(17, (u1 - u0) + 0.1), 1):
        for u in np.arange(u0, u1 - width + 0.1, 0.8):
            for a in rows[:8]:
                for b in rows[:6:-1]:
                    score = (b - a) ** 1.6 * width
                    if score <= best[0]:
                        break
                    if room.contains(box(u, a, u + width, b)):
                        best = (score, box(u, a, u + width, b))
                        break
    return best[1]


def strata(shape, floors, eaves):
    offsets = [0, 2.6, 1.0, 4.4, 2.2, 5.5]
    step = eaves / floors
    smooth = shape.buffer(-3).buffer(6).buffer(-3).simplify(0.35)
    return [
        b
        for k in range(floors)
        for b in body(smooth.buffer(-offsets[k]).simplify(0.3), k * step, (k + 1) * step, "flat")
    ]


def bodies(shape, entry, frame):
    eaves, roof, form = entry["eaves"], entry["roof"], entry.get("shape")
    if form in SHAPE_ONLY:
        return []
    if form in ("strata", "history-museum"):
        return strata(shape, entry["floors"], eaves)
    if form == "aberdeen":
        return body(shape, 0, eaves, "barrel")
    if roof == "nave":
        nave = find_nave(shape)
        aisles = shape.difference(nave.buffer(-0.3))
        parts = body(nave, 0, eaves, "nave", part="nave")
        return parts + [b for g in polygons(aisles) if g.area > 25 for b in body(tidy(g, 0.2), 0, eaves * 0.58, "low")]
    slant = (0, 0, 9) if form == "war-museum" else (1, 9, 0)
    parts = body(shape, 0, eaves, roof, **({"slant": slant} if roof == "tilt" else {}))
    for rise in entry.get("rises", []):
        (u0, u1, w0, w1), (hu, hw) = rise["box"], frame.half
        part = inset(shape.intersection(box(u0 * hu, w0 * hw, u1 * hu, w1 * hw)), 0.15)
        parts += body(part, min(eaves - 1, rise["eaves"] - 2), rise["eaves"], rise["roof"])
    return parts


def top(record):
    heights = [y for p in record["parts"] for m in p["meshes"] for y in m["points"][1::3]]
    heights += [t["eaves"] + t["rise"] for t in record.get("towers", [])]
    return round(max(heights, default=record.get("eaves", 0)), 1)


COPIED = ["name", "fr", "kind", "style", "year", "source", "lost", "line", "floors", "shape", "view", "gables", "of"]


def record(entry, shape):
    frame = Frame(shape, entry["front"])
    local = frame.local(shape)
    out = {k: entry[k] for k in COPIED if k in entry}
    out |= {"rings": [flat_ring(r) for r in [shape.exterior, *shape.interiors]]}
    out |= {"x": round(frame.x, 2), "z": round(frame.z, 2), "turn": round(frame.turn, 4)}
    out |= {"size": [round(2 * h, 1) for h in frame.half], "roof": entry["roof"], "eaves": entry["eaves"]}
    out["parts"] = bodies(local, entry, frame)
    for key in ("towers", "porticos"):
        if key in entry:
            out[key] = [
                t | {"at": [round(a * h, 2) for a, h in zip(t["at"], [*frame.half, *frame.half])]} for t in entry[key]
            ]
    for given, portico in zip(entry.get("porticos", []), out.get("porticos", [])):
        portico["at"][2] = round(given["at"][2] * frame.half[0 if given.get("side") else 1], 2)
        if given.get("side"):
            portico["at"][:2] = [round(a * frame.half[1], 2) for a in given["at"][:2]]
    out["height"] = entry.get("height") or top(out)
    return out


def curated(entries, osm):
    shapes = []
    for entry in entries:
        if "rings" in entry:
            outer, *holes = [np.reshape(r, (-1, 2)) for r in entry["rings"]]
            shape = Polygon(outer, holes)
        else:
            kind, number = entry["osm"].split("/")
            shape = outline(osm[(kind, int(number))])
        shapes.append(tidy(shape, 0.3))
    for i, entry in enumerate(entries):
        for j, other in enumerate(entries):
            shared = shapes[i].intersection(shapes[j]).area if i != j else 0
            if shared > 1 and (("lost" in other and "lost" not in entry) or shapes[j].area < shapes[i].area * 0.8):
                gap = 2 if "lost" in other else 0
                shapes[i] = tidy(shapes[i].difference(shapes[j].buffer(gap, join_style="mitre")), 0.1)
    return shapes


def bilingual(tags, campus):
    name = tags.get("name:en") or tags.get("name")
    if not name:
        return {"name": campus["name"], "fr": campus["fr"]}
    french = tags.get("name:fr") or (tags["name"] if tags.get("name:en") and tags["name"] != name else None)
    return {"name": name} | ({"fr": french} if french and french != name else {})


def storeys(tags, area):
    try:
        return max(1, min(24, round(float(tags["building:levels"]))))
    except KeyError, ValueError:
        return 2 if area < 500 else 3 if area < 2500 else 4


def campus_buildings(campuses, osm, taken):
    tree = shapely.STRtree(taken)
    for campus in campuses:
        ground = outline(osm[("way", campus["area"])]).buffer(15)
        for element in osm.values():
            tags = element.get("tags", {})
            if tags.get("amenity") == "parking" or "parking" in tags:
                continue
            if tags.get("building", "no") in ("no", "roof", "garage", "shed", "greenhouse"):
                continue
            shape = outline(element)
            if shape.is_empty or shape.area < 160 or not ground.contains(shape.centroid):
                continue
            shape = tidy(shape, 0.7)
            for j in tree.query(shape, predicate="intersects"):
                if shape.intersection(taken[j]).area > 1:
                    shape = shape.difference(taken[j].buffer(0.5))
            if shape.is_empty or largest(shape).area < 160:
                continue
            shape = tidy(shape, 0.3)
            floors = storeys(tags, shape.area)
            named = tags.get("name", "")
            looks = campus.get("styles", {}).items()
            style = next((s for words, s in looks if re.search(words, named)), campus["style"])
            yield (
                {
                    **bilingual(tags, campus),
                    "kind": campus["kind"],
                    "style": style,
                    "of": campus["name"],
                    "floors": floors,
                    "eaves": round(floors * 3.7 + 1, 1),
                    "roof": "flat",
                    "front": 150,
                },
                shape,
            )


def pack(array):
    return base64.b64encode(gzip.compress(array.tobytes(), 9, mtime=0)).decode()


def recount(cells, keep):
    counts, start = [], 0
    for key, first, count in cells:
        left = int(keep[first : first + count].sum())
        if left:
            counts.append([key, start, left])
        start += left
    return counts


def clear_city(shapes):
    city = json.loads(CITY.read_text())
    ox, oz = city["o"]
    lots = np.frombuffer(gzip.decompress(base64.b64decode(city["bld"])), LOT)
    trees = np.frombuffer(gzip.decompress(base64.b64decode(city["tree"])), TREE)
    a = lots["a"] / 65536 * 2 * math.pi
    x, z, l, d = lots["x"] / 2 + ox, lots["z"] / 2 + oz, lots["l"] / 8, lots["d"] / 8
    corners = [
        np.column_stack([x + np.cos(a) * l * s + np.sin(a) * d * t, z - np.sin(a) * l * s + np.cos(a) * d * t])
        for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))
    ]
    index = shapely.STRtree([s.buffer(5) for s in shapes])
    yards = shapely.STRtree([s.buffer(YARD) for s in shapes])
    keep = np.ones(len(lots), bool)
    keep[yards.query(shapely.polygons(np.stack(corners, 1)), predicate="intersects")[0]] = False
    alive = np.ones(len(trees), bool)
    alive[index.query(shapely.points(trees["x"] / 2 + ox, trees["z"] / 2 + oz), predicate="intersects")[0]] = False
    city["bld"], city["bc"] = pack(lots[keep]), recount(city["bc"], keep)
    city["tree"], city["tc"] = pack(trees[alive]), recount(city["tc"], alive)
    city["n"][:2] = int(keep.sum()), int(alive.sum())
    CITY.write_text(json.dumps(city, separators=(",", ":")))
    print(f"removed {(~keep).sum()} lots and {(~alive).sum()} trees")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--clear-city", action="store_true", help="drop trees within 5 m and lots within 14 m")
    args = parser.parse_args()
    source = json.loads((ROOT / "gen" / "landmarks.json").read_text())
    osm = read_osm()
    entries = source["landmarks"]
    shapes = curated(entries, osm)
    pairs = list(zip(entries, shapes))
    pairs += campus_buildings(source["campuses"], osm, list(shapes))
    seen, kept = shapely.STRtree([s for _, s in pairs]), []
    for i, (entry, shape) in enumerate(pairs):
        twins = [j for j in seen.query(shape, predicate="intersects") if j < i]
        if all(shape.intersection(pairs[j][1]).area < 0.05 * min(shape.area, pairs[j][1].area) for j in twins):
            kept.append((entry, shape))
        else:
            print("overlap, dropped:", entry["name"])
    records = [record(*pair) for pair in kept]
    OUT.write_text(json.dumps({"landmarks": records}, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(records)} landmarks, {OUT.stat().st_size / 1e6:.2f} MB")
    if args.clear_city:
        clear_city([s for _, s in kept])


if __name__ == "__main__":
    main()
