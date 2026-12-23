"""Meshes as arrays: thinning, normals, joining, and packing for the page."""

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def smooth_normals(points, triangles):
    a, b, c = (points[triangles[:, k]] for k in range(3))
    face = np.cross(b - a, c - a)
    out = np.zeros_like(points)
    for k, (p, q, r) in enumerate(((a, b, c), (b, c, a), (c, a, b))):
        angle = np.arccos(np.clip((unit(q - p) * unit(r - p)).sum(1), -1, 1))
        np.add.at(out, triangles[:, k], unit(face) * angle[:, None])
    return unit(out)


def thin(mesh, target, spare=None):
    """Collapses edges until `target` triangles are left; `spare` is 0 to 1, how much a vertex wants to stay."""
    points, triangles, uv, weights, tag = (mesh[k] for k in ("points", "triangles", "uv", "weights", "tag"))
    if len(triangles) <= target:
        return mesh
    data = bpy.data.meshes.new("thin")
    data.from_pydata(points.tolist(), [], triangles.tolist())
    layer = data.uv_layers.new(name="uv")
    layer.data.foreach_set("uv", uv.reshape(-1))
    for n in range(tag.max() + 1):
        data.materials.append(bpy.data.materials.new(f"tag{n}"))
    data.polygons.foreach_set("material_index", tag.astype(np.int32))
    ob = bpy.data.objects.new("thin", data)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    for b in range(weights.shape[1]):
        group = ob.vertex_groups.new(name=str(b))
        for i in np.flatnonzero(weights[:, b] > 0.001):
            group.add([int(i)], float(weights[i, b]), "REPLACE")
    modifier = ob.modifiers.new("thin", "DECIMATE")
    modifier.ratio = target / len(triangles)
    if spare is not None:
        group = ob.vertex_groups.new(name="spare")
        for i, v in enumerate(spare):
            group.add([i], float(1 - v), "REPLACE")
        modifier.vertex_group = "spare"
        modifier.vertex_group_factor = 1
    done = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    done.calc_loop_triangles()
    count = len(done.vertices)
    out_weights = np.zeros((count, weights.shape[1]))
    for v in done.vertices:
        for g in v.groups:
            if g.group < weights.shape[1]:
                out_weights[v.index, g.group] = g.weight
    loops = np.array([t.loops for t in done.loop_triangles])
    out = {
        "points": np.array([v.co for v in done.vertices]),
        "triangles": np.array([t.vertices for t in done.loop_triangles]),
        "uv": np.array([d.uv for d in done.uv_layers[0].data])[loops],
        "weights": out_weights / np.maximum(out_weights.sum(1, keepdims=True), 1e-6),
        "tag": np.array([t.material_index for t in done.loop_triangles]),
    }
    bpy.data.objects.remove(ob)
    return out


def borrow_normals(mesh, points, triangles, normals):
    tree = BVHTree.FromPolygons([Vector(p) for p in points], [tuple(map(int, t)) for t in triangles])
    out = []
    for p in mesh["points"]:
        at, _, face, _ = tree.find_nearest(Vector(p))
        corner = triangles[face]
        near = 1 / (np.linalg.norm(points[corner] - np.array(at), axis=1) + 1e-5)
        out.append((normals[corner] * near[:, None]).sum(0))
    return unit(np.array(out))


def join(*meshes):
    at = np.cumsum([0] + [len(m["points"]) for m in meshes])
    joined = {k: np.concatenate([m[k] for m in meshes]) for k in ("points", "uv", "weights", "normals", "tag")}
    joined["triangles"] = np.concatenate([m["triangles"] + a for m, a in zip(meshes, at, strict=False)])
    return joined


def octahedral(n):
    n = n / np.abs(n).sum(1, keepdims=True)
    folded = (1 - np.abs(n[:, [1, 0]])) * np.where(n[:, :2] >= 0, 1, -1)
    return np.where(n[:, 2:] >= 0, n[:, :2], folded)


def quarter(value, top):
    return np.clip(np.round(value * top), 0, top).astype(np.uint32)


def pack(mesh, low, size):
    """Sixteen bytes a vertex: place 3x16, normal 2x8, uv 2x16, three bones 3x5 and two weights 2x8."""
    points, triangles, uv = mesh["points"], mesh["triangles"], mesh["uv"]
    place = quarter((points - low) / size, 65535)
    normal = quarter(octahedral(mesh["normals"]) * 0.5 + 0.5, 255)
    order = np.argsort(-mesh["weights"], axis=1)[:, :3]
    weight = np.take_along_axis(mesh["weights"], order, 1)
    weight /= weight.sum(1, keepdims=True)
    order = np.where(weight > 0.002, order, order[:, :1])
    share = quarter(weight, 255)
    corner = triangles.reshape(-1)
    word = mesh["word"] if "word" in mesh else quarter(uv.reshape(-1, 2), 65535) @ np.array([1, 65536], np.uint32)
    words = np.stack(
        [
            place[corner, 0] | place[corner, 1] << 16,
            place[corner, 2] | normal[corner, 0] << 16 | normal[corner, 1] << 24,
            word,
            order[corner, 0].astype(np.uint32)
            | order[corner, 1].astype(np.uint32) << 5
            | order[corner, 2].astype(np.uint32) << 10
            | share[corner, 0] << 15
            | share[corner, 1] << 23,
        ],
        1,
    ).astype(np.uint32)
    vertices, index = np.unique(words, axis=0, return_inverse=True)
    first = np.full(len(vertices), len(index))
    np.minimum.at(first, index.reshape(-1), np.arange(len(index)))
    rank = np.empty(len(vertices), int)
    rank[np.argsort(first)] = np.arange(len(vertices))
    return vertices[np.argsort(first)], rank[index.reshape(-1)].astype(np.uint16)
