"""Hard-surface modelling with arrays: solids, bent tubes, sheets with rounded holes, baked light, quantised GLB."""

import json
import struct

import bpy  # noqa: F401
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import ConvexHull, cKDTree

PAINT, PLAIN, METAL, WOOD, RUBBER, LAMP, HEAD, FLOOR, STRAP, SCREEN, GLOSS, WINDOW, GLASS = range(13)
CREASE = np.cos(np.radians(40))


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def srgb(text):
    c = np.array([int(text[k : k + 2], 16) for k in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


class Solid:
    """Triangles with a material kind and a linear colour each."""

    def __init__(self):
        self.faces, self.kinds, self.colours = [np.zeros((0, 3, 3))], [np.zeros(0, int)], [np.zeros((0, 3))]

    def add(self, faces, kind, colour, away=None):
        """`away` is a direction, or `("from", point)`: faces turn to look along it."""
        faces = np.asarray(faces, float).reshape(-1, 3, 3)
        normal = np.cross(faces[:, 1] - faces[:, 0], faces[:, 2] - faces[:, 0])
        keep = np.linalg.norm(normal, axis=1) > 1e-9
        faces, normal = faces[keep], normal[keep]
        if away is not None:
            out = faces.mean(1) - np.asarray(away[1]) if isinstance(away[0], str) else np.asarray(away, float)
            wrong = (normal * out).sum(1) < 0
            faces[wrong] = faces[wrong][:, ::-1]
        self.faces.append(faces)
        self.kinds.append(np.full(len(faces), kind))
        self.colours.append(np.tile(srgb(colour) if isinstance(colour, str) else colour, (len(faces), 1)))
        return self

    def join(self, other, turn=0.0, at=(0, 0, 0), flip=False):
        faces, kinds, colours = other.soup()
        c, s = np.cos(turn), np.sin(turn)
        faces = faces @ np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]).T + np.asarray(at, float)
        if flip:
            faces = (faces * [-1, 1, 1])[:, ::-1]
        self.faces.append(faces)
        self.kinds.append(kinds)
        self.colours.append(colours)
        return self

    def soup(self):
        return np.concatenate(self.faces), np.concatenate(self.kinds), np.concatenate(self.colours)

    def hull(self, points, kind, colour):
        points = np.asarray(points, float)
        faces = points[ConvexHull(points).simplices]
        return self.add(faces, kind, colour, ("from", points.mean(0)))

    def box(self, size, at, kind, colour, bevel=0.0, tilt=0.0, turn=0.0):
        """`tilt` leans it about x, `turn` about y."""
        half = np.asarray(size, float) / 2
        signs = np.array([[a, b, c] for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)], float)
        if bevel:
            points = np.concatenate([signs * (half - bevel * (1 - np.eye(3)[k])) for k in range(3)])
        else:
            points = signs * half
        c, s = np.cos(tilt), np.sin(tilt)
        points = points @ np.array([[1, 0, 0], [0, c, -s], [0, s, c]]).T
        c, s = np.cos(turn), np.sin(turn)
        points = points @ np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]).T
        return self.hull(points + np.asarray(at, float), kind, colour)

    def tube(self, path, radius, kind, colour, sides=8, closed=False, caps=True, flat=1.0):
        path = np.asarray(path, float)
        ahead = np.roll(path, -1, 0) - path
        if not closed:
            ahead[-1] = ahead[-2]
        ahead = unit(ahead)
        along = unit(ahead + np.roll(ahead, 1, 0))
        if not closed:
            along[0], along[-1] = ahead[0], ahead[-1]
        side = unit(np.cross(along[0], [0.13, 0.99, 0.05] if abs(along[0][1]) < 0.9 else [1.0, 0.1, 0.0]))
        rings = []
        for p, t in zip(path, along, strict=True):
            side = unit(side - t * (side @ t))
            up = np.cross(t, side)
            a = np.arange(sides) * 2 * np.pi / sides
            rings.append(p + radius * (np.cos(a)[:, None] * side + np.sin(a)[:, None] * up * flat))
        rings = np.array(rings + rings[:1] if closed else rings)
        a, b = rings[:-1], rings[1:]
        c, d = np.roll(b, -1, 1), np.roll(a, -1, 1)
        middle = (path if closed else path[:-1])[:, None]
        for faces in (np.stack([a, b, c], 2), np.stack([a, c, d], 2)):
            out = faces.mean(2) - (middle + np.roll(path, -1, 0)[: len(middle), None]) / 2
            normal = np.cross(faces[:, :, 1] - faces[:, :, 0], faces[:, :, 2] - faces[:, :, 0])
            wrong = (normal * out).sum(2) < 0
            faces[wrong] = faces[wrong][:, ::-1]
            self.add(faces, kind, colour)
        if caps and not closed:
            for ring, away in ((rings[0], -along[0]), (rings[-1], along[-1])):
                self.add([[ring[0], ring[k], ring[k + 1]] for k in range(1, sides - 1)], kind, colour, away)
        return self

    def lathe(self, profile, at, axis, kind, colour, sides=16):
        """`profile` holds (radius, height along the axis)."""
        axis = unit(axis)
        side = unit(np.cross(axis, [0, 1, 0] if abs(axis[1]) < 0.9 else [1, 0, 0]))
        up = np.cross(axis, side)
        a = np.arange(sides + 1) * 2 * np.pi / sides
        round_ = np.cos(a)[:, None] * side + np.sin(a)[:, None] * up
        rings = np.array([np.asarray(at) + r * round_ + h * axis for r, h in profile])
        middle = np.asarray(at) + axis * (np.mean([h for _, h in profile]) - 0.02)
        a, b, c, d = rings[:-1, :-1], rings[1:, :-1], rings[1:, 1:], rings[:-1, 1:]
        return self.add(
            np.concatenate([np.stack([a, b, c], 2), np.stack([a, c, d], 2)]), kind, colour, ("from", middle)
        )

    def fill(self, outline, holes, kind, colour, away):
        """A flat polygon with holes."""
        from mathutils.geometry import tessellate_polygon

        rings = [np.asarray(r, float) for r in (outline, *holes)]
        points = np.concatenate(rings)
        faces = tessellate_polygon([[Vector(p) for p in r] for r in rings])
        return self.add(points[np.array(faces)], kind, colour, away)


class Sheet:
    """A bent grid of points with rounded holes cut along its lines."""

    def __init__(self, points):
        self.points = np.asarray(points, float)
        self.holes = []

    def at(self, r, c):
        rows, cols = self.points.shape[:2]
        i, j = min(int(r), rows - 2), min(int(c), cols - 2)
        s, t = r - i, c - j
        p = self.points
        return (p[i, j] * (1 - t) + p[i, j + 1] * t) * (1 - s) + (p[i + 1, j] * (1 - t) + p[i + 1, j + 1] * t) * s

    def cut(self, rows, cols, radius, steps=5):
        """Cuts the cells rows[0]..rows[1], cols[0]..cols[1]; `radius` in metres, one or four of them."""
        radius = [radius] * 4 if np.isscalar(radius) else radius
        self.holes.append((rows, cols, radius, steps))
        return len(self.holes) - 1

    def corner(self, hole, k):
        (r0, r1), (c0, c1), radius, steps = self.holes[hole]
        r, c, down, right = [(r0, c0, 1, 1), (r0, c1, 1, -1), (r1, c1, -1, -1), (r1, c0, -1, 1)][k]
        here = self.at(r, c)
        tall = np.linalg.norm(self.at(r + down, c) - here)
        wide = np.linalg.norm(self.at(r, c + right) - here)
        a, b = min(0.98, radius[k] / tall) * down, min(0.98, radius[k] / wide) * right
        if not radius[k]:
            return (r, c), [(r, c)]
        turn = np.linspace(0, np.pi / 2, steps + 1)
        arc = [(r + a * (1 - np.sin(t)), c + b * (1 - np.cos(t))) for t in turn]
        return (r, c), arc if k in (0, 2) else arc[::-1]

    def outline(self, hole):
        (r0, r1), (c0, c1), _, _ = self.holes[hole]
        arcs = [self.corner(hole, k)[1] for k in range(4)]
        out = [*arcs[0], *[(r0, c) for c in range(c0 + 1, c1)], *arcs[1], *[(r, c1) for r in range(r0 + 1, r1)]]
        out += [
            *arcs[2],
            *[(r1, c) for c in range(c1 - 1, c0, -1)],
            *arcs[3],
            *[(r, c0) for r in range(r1 - 1, r0, -1)],
        ]
        return np.array([self.at(r, c) for r, c in out])

    def solid(self):
        """Triangles of the sheet with their cell (row, column)."""
        rows, cols = self.points.shape[:2]
        gone = np.zeros((rows - 1, cols - 1), bool)
        faces, cells = [], []
        for hole, ((r0, r1), (c0, c1), _, _) in enumerate(self.holes):
            gone[r0:r1, c0:c1] = True
            for k in range(4):
                (r, c), arc = self.corner(hole, k)
                tip = self.at(r, c)
                for a, b in zip(arc, arc[1:], strict=False):
                    faces.append([tip, self.at(*a), self.at(*b)])
                    cells.append((r - (k > 1), c - (k in (1, 2))))
        p = self.points
        for i, j in np.argwhere(~gone):
            faces += [[p[i, j], p[i, j + 1], p[i + 1, j + 1]], [p[i, j], p[i + 1, j + 1], p[i + 1, j]]]
            cells += [(i, j)] * 2
        return np.array(faces).reshape(-1, 3, 3), np.array(cells).reshape(-1, 2)

    def pane(self, hole):
        """The triangles that close a hole."""
        (r0, r1), (c0, c1), _, _ = self.holes[hole]
        arcs = {self.corner(hole, k)[0]: self.corner(hole, k)[1] for k in range(4)}
        faces = []
        for i in range(r0, r1):
            for j in range(c0, c1):
                ring = []
                for spot in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)):
                    ring += arcs.get(spot, [spot])
                ring = [self.at(r, c) for r, c in ring]
                faces += [[ring[0], ring[k], ring[k + 1]] for k in range(1, len(ring) - 1)]
        return np.array(faces)


def inward(outline, by, deep=0.0, away=None):
    """The outline drawn in by `by`, and pushed `deep` against `away`."""
    middle = outline.mean(0)
    along = unit(np.roll(outline, -1, 0) - np.roll(outline, 1, 0))
    face = unit(np.cross(outline - middle, along)).mean(0) if away is None else away
    face = unit(np.broadcast_to(face, outline.shape))
    into = unit(np.cross(face, along))
    into *= np.sign(((middle - outline) * into).sum(1))[:, None]
    return outline + into * by - face * deep


def strip(a, b, closed=True):
    """Triangles between two outlines of the same length."""
    if closed:
        a, b = np.concatenate([a, a[:1]]), np.concatenate([b, b[:1]])
    return np.concatenate([np.stack([a[:-1], b[:-1], b[1:]], 1), np.stack([a[:-1], b[1:], a[1:]], 1)])


def creased(faces):
    """A normal for each corner: the mean of the faces around it that turn less than the crease."""
    normal = np.cross(faces[:, 1] - faces[:, 0], faces[:, 2] - faces[:, 0])
    flat = unit(normal)
    corners = faces.reshape(-1, 3)
    _, spot = np.unique((corners * 2000).round().astype(int), axis=0, return_inverse=True)
    spot = spot.ravel()
    face = np.repeat(np.arange(len(faces)), 3)
    order = np.argsort(spot, kind="stable")
    counts = np.bincount(spot)
    starts = np.concatenate([[0], np.cumsum(counts)[:-1]])
    mine = np.repeat(order, counts[spot[order]])
    offset = np.arange(len(mine)) - np.repeat(np.cumsum(counts[spot[order]]) - counts[spot[order]], counts[spot[order]])
    theirs = order[starts[spot[mine]] + offset]
    near = (flat[face[mine]] * flat[face[theirs]]).sum(1) > CREASE
    out = np.zeros_like(corners)
    np.add.at(out, mine[near], normal[face[theirs[near]]])
    return unit(out).reshape(-1, 3, 3)


def baked(points, normals, faces, kinds, rays=72):
    """How much sky and how much lamp light reaches each point."""
    ground = np.array([[[-40, 0, -40], [-40, 0, 40], [40, 0, 40]], [[-40, 0, -40], [40, 0, 40], [40, 0, -40]]], float)
    every = np.concatenate([faces, ground])
    tree = BVHTree.FromPolygons(every.reshape(-1, 3).tolist(), np.arange(len(every) * 3).reshape(-1, 3).tolist())
    lamp = np.concatenate([kinds == LAMP, [False, False]])
    k = np.arange(rays) + 0.5
    high = np.sqrt(1 - k / rays)
    turn = k * np.pi * (3 - np.sqrt(5))
    out = np.stack([np.sqrt(k / rays) * np.cos(turn), np.sqrt(k / rays) * np.sin(turn), high], 1)
    spots, back = np.unique(np.concatenate([points, normals], 1).round(3), axis=0, return_inverse=True)
    sky, warm = np.zeros(len(spots)), np.zeros(len(spots))
    for i, row in enumerate(spots):
        p, n = row[:3], unit(row[3:])
        side = unit(np.cross(n, [0, 1, 0] if abs(n[1]) < 0.9 else [1, 0, 0]))
        frame = np.stack([side, np.cross(n, side), n])
        start = Vector(p + n * 0.006)
        for d in out @ frame:
            _, _, hit, far = tree.ray_cast(start, Vector(d))
            if hit is None:
                sky[i] += 1
            else:
                sky[i] += 0.42 * min(1, far / 1.1)
                warm[i] += 1 if lamp[hit] else 0.05 * min(1, far / 0.8)
    return (sky / rays)[back.ravel()], (warm / rays)[back.ravel()]


def mesh(solid, light=(1, 0), extra=0, against=None):
    """Welded arrays of a solid: position, normal, colour, (kind, sky, lamp, extra); light is baked `against` a soup."""
    faces, kinds, colours = solid.soup()
    normals = creased(faces)
    points, normals = faces.reshape(-1, 3), normals.reshape(-1, 3)
    sky, warm = (np.full(len(points), share) for share in light)
    if against is not None:
        around, tags = against
        into = np.repeat(faces.mean(1), 3, 0) - points
        far = np.linalg.norm(into, axis=1, keepdims=True)
        sky, warm = baked(points + into * np.minimum(0.35, 0.06 / np.maximum(far, 1e-6)), normals, around, tags)
        place = np.concatenate([points * 1000, normals * 50], 1).round().astype(np.int64)
        spot = np.unique(place, axis=0, return_inverse=True)[1].ravel()
        size = np.repeat(np.linalg.norm(np.cross(faces[:, 1] - faces[:, 0], faces[:, 2] - faces[:, 0]), axis=1), 3)
        whole = np.maximum(np.bincount(spot, size), 1e-12)
        sky, warm = (np.bincount(spot, v * size)[spot] / whole[spot] for v in (sky, warm))
    kind, colour = np.repeat(kinds, 3), np.repeat(colours, 3, 0)
    root = np.sqrt(np.clip(colour, 0, 1))
    tail = np.stack([kind, sky * 255, np.clip(warm * 2.2, 0, 1) * 255, np.full(len(kind), extra * 255)], 1)
    row = np.concatenate([points * 1000, normals * 127, root * 255, tail], 1).round().astype(np.int32)
    whole, first, index = np.unique(row, axis=0, return_index=True, return_inverse=True)
    order = np.argsort(np.argsort(first))
    whole = whole[np.argsort(first)]
    index = order[index.ravel()].reshape(-1, 3)
    index = index[(index[:, 0] != index[:, 1]) & (index[:, 1] != index[:, 2]) & (index[:, 0] != index[:, 2])]
    return {"rows": whole, "index": index}


def glb(meshes, path):
    """KHR_mesh_quantization: places in millimetres, normals in bytes, no decoder needed."""
    blob, views, accessors, out, nodes = b"", [], [], [], []

    def store(data, kind, count, part, target, **more):
        nonlocal blob
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": data.nbytes, "target": target})
        if part[1]:
            views[-1]["byteStride"] = part[1]
        blob += data.tobytes() + b"\0" * (-data.nbytes % 4)
        accessors.append({"bufferView": len(views) - 1, "componentType": part[0], "count": count, "type": kind, **more})
        return len(accessors) - 1

    for name, m in meshes.items():
        rows, index = m["rows"], m["index"]
        n = len(rows)
        place = np.zeros((n, 4), np.int16)
        place[:, :3] = rows[:, :3]
        normal = np.zeros((n, 4), np.int8)
        normal[:, :3] = rows[:, 3:6]
        low, high = rows[:, :3].min(0).tolist(), rows[:, :3].max(0).tolist()
        colour = np.full((n, 4), 255, np.uint8)
        colour[:, :3] = rows[:, 6:9]
        attributes = {
            "POSITION": store(place, "VEC3", n, (5122, 8), 34962, min=low, max=high),
            "NORMAL": store(normal, "VEC3", n, (5120, 4), 34962, normalized=True),
            "COLOR_0": store(colour, "VEC4", n, (5121, 4), 34962, normalized=True),
            "_BAKE": store(rows[:, 9:13].clip(0, 255).astype(np.uint8), "VEC4", n, (5121, 4), 34962, normalized=True),
        }
        wide = np.uint16 if n < 65536 else np.uint32
        code = 5123 if n < 65536 else 5125
        points = store(index.astype(wide).ravel(), "SCALAR", index.size, (code, 0), 34963)
        nodes.append({"mesh": len(out), "name": name, "scale": [0.001] * 3})
        out.append({"name": name, "primitives": [{"attributes": attributes, "indices": points}]})
    head = {
        "asset": {"version": "2.0", "generator": "tools/models"},
        "extensionsUsed": ["KHR_mesh_quantization"],
        "extensionsRequired": ["KHR_mesh_quantization"],
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": out,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    text = json.dumps(head, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    size = 12 + 8 + len(text) + 8 + len(blob)
    parts = [struct.pack("<4sII", b"glTF", 2, size), struct.pack("<I4s", len(text), b"JSON"), text]
    path.write_bytes(b"".join([*parts, struct.pack("<I4s", len(blob), b"BIN\0"), blob]))


def near(points, others):
    return cKDTree(others).query(points)[0]
