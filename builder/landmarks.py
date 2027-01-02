"""The landmarks of the earlier game as rows for the parts system of the page: sh py.sh landmarks.py /full/path/out.json

landmarks.json is the table: name, map id, style, storeys, and towers, porticos and raised boxes as fractions of the outline. The outline is ours, by the same map id. Heights and the exact place of a tower come from the laser scan; the numbers of the table stand only where the scan shows nothing. Local metres: u to the right of the front, w out of the front, heights from the ground round the house."""

import collections
import json
import math
import re
import sys
import unicodedata
from itertools import pairwise

import numpy as np
import shapely
from shapely.geometry import LineString, Polygon, box
from shapely.ops import split, unary_union

from land import CHUNK, HERE, MX, MY, PAD, heights, number, to

STEP = 0.5
PITCH = {"chateau": (1.55, 6.5), "hip": (0.62, 40), "low": (0.3, 40), "glass": (0.35, 40)}
MODELLED = {
    "Tabaret Hall",
    "Peace Tower",
    "Library of Parliament",
    "Centre Block",
    "East Block",
    "West Block",
    "Confederation Building",
    "Justice Building",
    "Supreme Court of Canada",
    "Château Laurier",
    "Union Station",
    "Notre-Dame Cathedral Basilica",
    "National Gallery of Canada",
    "Canadian Museum of History",
    "Museum of History, curators’ wing",
    "National War Memorial",
    "Victoria Memorial Museum",
    "Connaught Building",
    "Commissariat, Bytown Museum",
    "National Arts Centre",
    "Canadian War Museum",
    "ByWard Market Building",
    "Lord Elgin Hotel",
    "Maman",
}


def largest(shape):
    return max((g for g in getattr(shape, "geoms", [shape]) if g.geom_type == "Polygon"), key=lambda g: g.area)


def polygons(shape):
    return [g for g in getattr(shape, "geoms", [shape]) if g.geom_type == "Polygon" and g.area > 0.5]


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


def scan(x, y, which=1):
    a, b = np.floor(np.asarray(x) / CHUNK).astype(int), np.floor(np.asarray(y) / CHUNK).astype(int)
    out = np.zeros(len(a))
    for i, j in set(zip(a.tolist(), b.tolist())):
        s = (a == i) & (b == j)
        out[s] = heights(i, j)[which][
            (np.asarray(y)[s] - j * CHUNK + PAD).astype(int), (np.asarray(x)[s] - i * CHUNK + PAD).astype(int)
        ]
    return out


def grid(shape, step=1.0):
    x0, y0, x1, y1 = shape.bounds
    X, Y = np.meshgrid(np.arange(x0 + step / 2, x1, step), np.arange(y0 + step / 2, y1, step))
    k = shapely.contains_xy(shape, X, Y)
    return X[k], Y[k]


class Place:
    """One building in its own axes, with the laser scan read in them."""

    def __init__(self, shape, front):
        self.frame = Frame(shape, front)
        self.shape = self.frame.local(shape)
        rim = self.shape.buffer(4).difference(self.shape.buffer(1))
        self.base = float(np.median(self.read(*grid(rim), 0) + 0))

    def world(self, u, w):
        f = self.frame
        return f.x + np.asarray(u) * f.fz + np.asarray(w) * f.fx, -(f.z - np.asarray(u) * f.fx + np.asarray(w) * f.fz)

    def local(self, x, y):
        f = self.frame
        a, b = x - f.x, -y - f.z
        return a * f.fz - b * f.fx, a * f.fx + b * f.fz

    def read(self, u, w, which=1):
        return scan(*self.world(u, w), which)

    def high(self, u, w):
        return self.read(u, w) - self.base

    def ground(self, u, w):
        return float(self.read(np.array([u]), np.array([w]), 0)[0]) - self.base

    def ring(self, shape):
        out = [np.round(np.c_[self.world(*np.array(r.coords)[:-1].T)], 2) for r in [shape.exterior, *shape.interiors]]
        return [
            (
                r
                if (np.roll(r[:, 0], -1) * r[:, 1] - r[:, 0] * np.roll(r[:, 1], -1)).sum() * (-1 if k else 1) < 0
                else r[::-1]
            ).tolist()
            for k, r in enumerate(out)
        ]


def measured(place, shape, kind, towers):
    """Eaves and ridge of one body from the scan, without the towers that stand in it; nothing where the scan has too few points."""
    free = shape.buffer(-0.7).difference(
        unary_union([box(u - s / 2 - 1, w - s / 2 - 1, u + s / 2 + 1, w + s / 2 + 1) for u, w, s in towers])
        if towers
        else Polygon()
    )
    if free.is_empty:
        return None
    u, w = grid(free)
    h = place.high(u, w) if len(u) else np.zeros(0)
    if len(h) < 12 or np.median(h) < 2.2:
        return None
    if kind in ("flat", "crenel", "none", "mansard"):
        deck = float(np.median(h[h > np.percentile(h, 30) - 0.01]))
        return deck - (float(np.clip(0.27 * deck, 2.4, 6.5)) if kind == "mansard" else 0), float(np.percentile(h, 97))
    d = shapely.distance(shape.boundary, shapely.points(u, w))
    near = h[d < 2.2] if (d < 2.2).sum() > 8 else h
    return float(np.percentile(near, 45)), float(np.percentile(h, 96))


def body(place, shape, low, eaves, kind, part, towers, slant=(1, 0, 0), like=None):
    out = []
    for g in polygons(shapely.orient_polygons(shape)):
        if g.area < 4:
            continue
        got = measured(place, g, kind, towers) if like is None else None
        e = eaves
        source = "table"
        if got and 0.45 * eaves < got[0] < 2.2 * eaves:
            e, source = got[0], "scan"
        if like is not None:
            e = like
        e = round(float(e), 2)
        meshes = {m["material"]: m for m in cover(g, e, kind, slant)}
        top = max((v for m in meshes.values() for v in m["points"][1::3]), default=e)
        stretch = 1.0
        if source == "scan" and kind not in ("flat", "crenel", "none") and top > e + 0.5:
            stretch = float(np.clip((max(got[1], e + 0.8) - e) / (top - e), 0.35, 1.7))

        def tris(name):
            m = meshes.get(name)
            if not m:
                return []
            p = np.array(m["points"]).reshape(-1, 3)
            x, y = place.world(p[:, 0], p[:, 2])
            z = np.where(p[:, 1] > e, e + (p[:, 1] - e) * stretch, p[:, 1])
            q = np.round(np.c_[x, y, z], 2)
            return q[np.array(m["faces"]).reshape(-1, 3)].tolist()

        rings = place.ring(g)
        out.append(
            {
                "ring": rings[0],
                "holes": rings[1:],
                "min": round(low, 2),
                "eaves": round(e, 2),
                "top": round(e + (top - e) * stretch, 2),
                "kind": kind,
                "part": part,
                "from": source,
                "tris": tris("roof"),
                "deck": tris("deck"),
                "glass": tris("glass") if kind == "glass" else [],
                "panes": tris("glass") if kind == "saw" else [],
                "lip": tris("gable") if kind in ("flat", "crenel", "none") else [],
            }
        )
    return out


def settle(place, t, taken):
    """Where the tower of the table really stands: the square nearby that rises most above what is round it, and if none does, the best one anywhere on the outline."""
    half = place.frame.half
    s = t["size"]
    u0, w0 = place.local(*t["place"]) if "place" in t else (t["at"][0] * half[0], t["at"][1] * half[1])
    total = t["eaves"] + t["rise"]
    best = None
    inner = np.array([(a, b) for a in np.linspace(-0.35, 0.35, 5) for b in np.linspace(-0.35, 0.35, 5)]) * s
    ring = (
        np.array(
            [
                (a * q, b * q)
                for q in (0.9, 1.1)
                for a, b in [(-1, 0), (1, 0), (0, -1), (0, 1), (-0.7, -0.7), (0.7, -0.7), (-0.7, 0.7), (0.7, 0.7)]
            ]
        )
        * s
    )

    def search(spots, pull):
        found = None
        for u, w in spots:
            if any(math.hypot(u - a, w - b) < 0.45 * (s + c) for a, b, c in taken):
                continue
            a = place.high(inner[:, 0] + u, inner[:, 1] + w)
            b = place.high(ring[:, 0] + u, ring[:, 1] + w)
            lift = float(np.median(a) - np.median(b))
            score = lift - pull * math.hypot(u - u0, w - w0)
            if found is None or score > found[0]:
                found = (score, u, w, float(a.max()), float(np.median(a)), lift)
        return found or (0, u0, w0, 0.0, 0.0, 0.0)

    near = np.arange(-7, 7.1, 1)
    good = lambda b: b[5] > 2 and b[3] > 0.55 * total
    best = search([(u0 + a, w0 + b) for a in near for b in near], 0.25)
    if not good(best):
        wide = search(list(zip(*[v.tolist() for v in grid(place.shape, 2.0)])), 0.06)
        if good(wide):
            best = wide
    _, u, w, top, middle, lift = best
    if t["top"] == "mansard":
        top = float(np.percentile(place.high(inner[:, 0] + u, inner[:, 1] + w), 75))
    flat = t["top"] in ("crenel", "flat", "lantern-glass", "glass-hex", "chimney")
    eaves, rise, source = t["eaves"], t["rise"], "table"
    if good(best):
        source = "scan"
        if flat:
            eaves = middle
        elif (
            top > 0.72 * total
            and top < total
            and t["top"] in ("spire", "tin-spire", "cone", "pyramid", "chateau")
            and s < 11
        ):
            k = max(top / total, 0.92)
            eaves, rise = eaves * k, rise * k
        else:
            k = min(top / total, 1.35)
            eaves, rise = eaves * k, rise * k
    else:
        u, w = u0, w0
    x, y = place.world(u, w)
    return (u, w, s), {
        **{k: t[k] for k in ("size", "top", "roof", "mast") if k in t},
        "sides": t.get("sides", 4),
        "at": [round(float(x), 2), round(float(y), 2)],
        "eaves": round(eaves, 2),
        "rise": round(rise, 2),
        "from": source,
        "seen": round(top, 1),
        "told": round(total, 1),
    }


def face_of(place, u, inward=True):
    """The outermost wall towards the front at u."""
    w0, w1 = place.shape.bounds[1], place.shape.bounds[3]
    hit = place.shape.intersection(LineString([(u, w0 - 1), (u, w1 + 1)]))
    return hit.bounds[3] if not hit.is_empty else w1


def door(place, u, wide, high):
    w = face_of(place, u)
    x, y = place.world(u, w)
    f = place.frame
    z = max(place.ground(u, w + 1.5), place.ground(u, w + 0.8))
    return {
        "at": [round(float(x), 2), round(float(y), 2)],
        "face": round(math.degrees(math.atan2(-f.fz, f.fx)), 2),
        "wide": wide,
        "from": round(z + 0.05, 2),
        "to": round(z + 0.05 + high, 2),
        "ground": round(place.ground(u, w + 1.5), 2),
    }


def record(row, shape, own):
    place = Place(shapely.transform(shape, lambda p: p * [1, -1]), row["front"])
    local = place.shape
    f = place.frame
    form, kind, eaves = row.get("shape"), row["roof"], row["eaves"]
    spots, towers = [], []
    for t in row.get("towers", []):
        s, o = settle(place, t, spots)
        spots.append(s)
        towers.append(o)
    main = []
    mid = 0.0
    if kind == "nave":
        nave = find_nave(local)
        mid = (nave.bounds[0] + nave.bounds[2]) / 2
        main = body(place, nave, -4, eaves, "nave", "nave", spots)
        top = main[0]["eaves"]
        main += [
            b
            for g in polygons(local.difference(nave.buffer(-0.3)))
            if g.area > 25
            for b in body(place, tidy(g, 0.2), -4, top * 0.58, "low", "aisle", spots)
        ]
    elif form == "aberdeen":
        main = body(place, local, -4, eaves, "barrel", "main", spots)
    elif kind == "tilt":
        main = body(place, local, -4, eaves, "tilt", "main", spots, (1, 9, 0))
    else:
        main = body(place, local, -4, eaves, "flat" if kind == "crenel" else kind, "main", spots)
    crenel = kind == "crenel"
    for r in row.get("rises", []):
        (u0, u1, w0, w1), (hu, hw) = r["box"], f.half
        piece = inset(local.intersection(box(u0 * hu, w0 * hw, u1 * hu, w1 * hw)), 0.15)
        if not piece.is_empty:
            main += [
                b
                for b in body(
                    place,
                    piece,
                    max(0, main[0]["eaves"] - 1),
                    r["eaves"],
                    "flat" if r["roof"] == "crenel" else r["roof"],
                    "rise",
                    spots,
                )
                if b["eaves"] > main[0]["eaves"] + 0.8
            ]
    porticos = []
    for p in row.get("porticos", []):
        side = p.get("side")
        a, b = [v * f.half[1 if side else 0] for v in p["at"][:2]]
        half = f.half[0 if side else 1]
        reach = min(p["at"][2] * half, half)
        m = (a + b) / 2
        if not side:
            reach = min(reach, face_of(place, m))
        x, y = place.world(*((reach, -m) if side else (m, reach)))
        turn = math.degrees(math.atan2(-f.fz, f.fx)) + (-90 if side else 0)
        g = place.ground(*((reach + 3, -m) if side else (m, reach + 3)))
        porticos.append(
            {
                "at": [round(float(x), 2), round(float(y), 2)],
                "face": round(turn, 2),
                "wide": round(b - a, 2),
                "columns": p["columns"],
                "high": round(min(p["height"], main[0]["eaves"]), 2),
                "pediment": p["pediment"],
                "square": p.get("square", False),
                "ground": round(g, 2),
            }
        )
    gables = row.get("gables")
    if isinstance(gables, list):
        done = []
        for g in gables:
            u = g["at"] * f.half[0]
            x, y = place.world(u, face_of(place, u))
            done.append(
                {
                    **g,
                    "at": [round(float(x), 2), round(float(y), 2)],
                    "face": round(math.degrees(math.atan2(-f.fz, f.fx)), 2),
                }
            )
        gables = done
    first = next(((u, w) for u, w, s in spots if abs(u) < 0.25 * f.half[0] and w > 0.5 * f.half[1]), None)
    church = "church" in row["style"]
    doors = (
        [door(place, first[0] if first else mid, 2.2 if church else 1.9, 3.4 if church else 2.9)]
        if form not in ("war-memorial", "spider")
        else []
    )
    name = unicodedata.normalize("NFKD", re.sub("[’']", "", row["name"])).encode("ascii", "ignore").decode().lower()
    slug = re.sub("[^a-z0-9]+", "-", name).strip("-")
    x, y = shape.centroid.coords[0]
    return {
        "own": own,
        "name": row["name"],
        "file": slug,
        "style": row["style"],
        "dress": row.get("dress", {}),
        "floors": row["floors"],
        "kind": row["kind"],
        "shape": form,
        **({"porch": row["porch"]} if "porch" in row else {}),
        **({"gables": gables} if gables else {}),
        "base": round(place.base, 2),
        "x": round(x, 1),
        "y": round(y, 1),
        "crenel": crenel,
        "turn": round(math.degrees(math.atan2(f.fx, f.fz)), 2),
        "parts": main,
        "towers": towers,
        "porticos": porticos,
        "doors": doors,
        "asked": {
            "towers": len(row.get("towers", [])),
            "porticos": len(row.get("porticos", [])),
            "rises": len(row.get("rises", [])),
            "roof": kind,
        },
    }


def ours():
    B = collections.defaultdict(list)
    for f in json.loads((HERE / "cache/ov_building.geojson").read_text())["features"]:
        B[number(f)].append(f)
    return B


def made(rows, B):
    out, left = [], []
    flat = lambda f: shapely.transform(
        shapely.from_geojson(json.dumps(f["geometry"])),
        lambda p: np.stack(to.transform(p[:, 0], p[:, 1]), 1) - [MX, MY],
    )
    for row in rows:
        if row["name"] in MODELLED:
            continue
        if row.get("wait"):
            left.append([row["name"], row.get("osm"), row["wait"]])
            continue
        n = int(row["osm"].split("/")[1]) if "osm" in row else 0
        if n not in B:
            left.append([row["name"], row.get("osm"), "lost" if row.get("lost") else "no outline"])
            continue
        out.append(record(row, tidy(unary_union([flat(f) for f in B[n]]), 0.3), n))
    return out, left


def main():
    out, left = made(json.loads((HERE / "landmarks.json").read_text())["landmarks"], ours())
    json.dump({"rows": out, "left": left}, open(sys.argv[1], "w"), ensure_ascii=False)
    T = [t for r in out for t in r["towers"]]
    P = [p for r in out for p in r["parts"]]
    print(
        len(out),
        "buildings,",
        len(left),
        "left;",
        len(T),
        "towers,",
        sum(t["from"] == "scan" for t in T),
        "from the scan;",
        len(P),
        "bodies,",
        sum(p["from"] == "scan" for p in P),
        "from the scan;",
        sum(len(r["porticos"]) for r in out),
        "porticos",
    )


if __name__ == "__main__":
    main()
