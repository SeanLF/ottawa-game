"""Microsoft Rocketbox avatars and motion clips as arrays, metres, y up, facing +z."""

import urllib.request
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
STORE = ROOT / "build" / "rocketbox"
SOURCE = "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets"


def fetch(folder, name):
    path = STORE / name
    if not path.exists():
        STORE.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(f"{SOURCE}/{folder}/{name}", headers={"User-Agent": "asset-fetch/1.0"})
        path.write_bytes(urllib.request.urlopen(request, timeout=90).read())
    return path


def cached(name, make):
    path = STORE / f"{name}.npz"
    if not path.exists():
        np.savez(path, **make())
    with np.load(path) as data:
        return {key: data[key] for key in data.files}


def upright(p):
    return np.asarray(p)[..., [0, 2, 1]] * [1, 1, -1]


def turned(q):
    return np.asarray(q)[..., [1, 3, 2, 0]] * [1, 1, -1, 1]


def load(path, anim):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(path), use_anim=anim)
    return next(o for o in bpy.data.objects if o.type == "ARMATURE")


def plain(name):
    return name.split(" ", 1)[1]


def around(n):
    i = np.arange(n) + 0.5
    polar = np.arccos(1 - 2 * i / n)
    turn = np.pi * (1 + 5**0.5) * i
    return np.stack([np.cos(turn) * np.sin(polar), np.sin(turn) * np.sin(polar), np.cos(polar)], 1)


def visible(points, triangles):
    tree = BVHTree.FromPolygons([Vector(p) for p in points], [tuple(map(int, t)) for t in triangles])
    a, b, c = (points[triangles[:, k]] for k in range(3))
    normal = np.cross(b - a, c - a)
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
    seen = np.zeros(len(triangles), bool)
    directions = around(80)
    for i, middle in enumerate((a + b + c) / 3):
        start = Vector(middle + normal[i] * 0.0006)
        rays = directions[directions @ normal[i] > 0.05]
        seen[i] = any(tree.ray_cast(start, Vector(d))[0] is None for d in rays)
    return seen


def avatar(folder, name):
    def make():
        arm = load(fetch(f"Avatars/{folder}/{name}/Export", f"{name}.fbx"), False)
        body = next(o for o in bpy.data.objects if o.type == "MESH")
        mesh = body.data
        mesh.calc_loop_triangles()
        place = np.array(body.matrix_world)
        points = np.array([v.co for v in mesh.vertices]) @ place[:3, :3].T + place[:3, 3]
        triangles = np.array([t.vertices for t in mesh.loop_triangles])
        loops = np.array([t.loops for t in mesh.loop_triangles])
        bones = [plain(b.name) for b in arm.data.bones]
        groups = [plain(g.name) for g in body.vertex_groups]
        weights = np.zeros((len(points), len(bones)))
        for v in mesh.vertices:
            for g in v.groups:
                weights[v.index, bones.index(groups[g.group])] += g.weight
        rest = [arm.matrix_world @ b.matrix_local for b in arm.data.bones]
        keep = visible(points, triangles)
        return {
            "points": upright(points),
            "triangles": triangles[keep],
            "uv": np.array([d.uv for d in mesh.uv_layers[0].data])[loops][keep] * [1, -1] + [0, 1],
            "material": np.array([t.material_index for t in mesh.loop_triangles])[keep],
            "materials": np.array([m.name for m in mesh.materials]),
            "bones": np.array(bones),
            "parent": np.array([bones.index(plain(b.parent.name)) if b.parent else -1 for b in arm.data.bones]),
            "weights": weights / np.maximum(weights.sum(1, keepdims=True), 1e-6),
            "joints": upright([m.translation for m in rest]),
            "turns": turned([m.to_quaternion() for m in rest]),
        }

    return cached(name, make)


def clip(name, moving=False):
    def make():
        folder = "Animations/all_animations_max_motextr_" + ("xy" if moving else "static")
        arm = load(fetch(folder, f"{name}.max.fbx"), True)
        first, last = (round(v) for v in arm.animation_data.action.frame_range)
        turns, joints = [], []
        for frame in range(first, last + 1):
            bpy.context.scene.frame_set(frame)
            pose = [arm.matrix_world @ b.matrix for b in arm.pose.bones]
            turns.append([m.to_quaternion() for m in pose])
            joints.append([m.translation for m in pose])
        return {
            "bones": np.array([plain(b.name) for b in arm.pose.bones]),
            "turns": turned(turns),
            "joints": upright(joints),
            "fps": np.array(bpy.context.scene.render.fps),
        }

    return cached(name, make)
