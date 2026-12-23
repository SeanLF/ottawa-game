"""Clothes for every season, cut on the women's and on the men's form, worn by everyone: site/models/clothes.bin."""

import json
import struct
import sys

import numpy as np
import rocketbox
from form import ARM, ARMS, LEG, Form, body, ease, reach, tree
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from motion import AT, BONES
from people import Pack
from scipy import ndimage
from shape import pack as packed
from shape import unit

OUT = rocketbox.ROOT / "site" / "models" / "clothes.bin"
KINDS = ("skin", "coat", "trim", "fur", "dark", "shoe", "hat", "scarf")
KINDS += ("glove", "leg", "metal", "bag", "straw", "rim", "lining", "band")
KIND = {name: i for i, name in enumerate(KINDS)}
PI = np.pi


class Cloth:
    """Grids of points laid around a form."""

    def __init__(self, form, fine):
        self.form, self.fine, self.parts = form, fine, []

    def grid(self, points, kind, weights, uv=None, close=True, out=None, inner=False):
        """Rows of points joined into a skin; `kind` one name, or one a strip; `out` a point inside, one a row."""
        points = np.asarray(points, float)
        n, m = points.shape[:2]
        inside = points.mean(1, keepdims=True) if out is None else np.asarray(out, float).reshape(n, 1, 3)
        if close:
            ring = np.concatenate([points[:, -1:], points, points[:, :1]], 1)
            across = ring[:, 2:] - ring[:, :-2]
        else:
            across = np.gradient(points, axis=1)
        down = np.gradient(points, axis=0) if n > 1 else np.zeros_like(points)
        away = points - inside
        normals = unit(np.cross(across, down))
        normals = -normals if np.sum(normals * away) < 0 else normals
        lost = np.linalg.norm(normals, axis=-1, keepdims=True) < 0.5
        tip = unit(away.mean(1, keepdims=True) + 1e-9)
        normals = np.where(lost, tip, normals) * (-1 if inner else 1)
        if uv is None:
            uv = self.metres(points, close)
        if close:
            points, normals = (np.concatenate([v, v[:, :1]], 1) for v in (points, normals))
            weights = np.concatenate([weights.reshape(n, m, -1), weights.reshape(n, m, -1)[:, :1]], 1)
            m += 1
        i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing="ij")
        k = (i * m + j).reshape(-1)
        faces = np.concatenate([np.stack([k, k + 1, k + m + 1], 1), np.stack([k, k + m + 1, k + m], 1)])
        strip = np.tile(i.reshape(-1), 2)
        a, b, c = (points.reshape(-1, 3)[faces[:, x]] for x in range(3))
        face = np.cross(b - a, c - a)
        solid = np.linalg.norm(face, axis=1) > 1e-9
        turned = np.sum(face * normals.reshape(-1, 3)[faces[:, 0]]) < 0
        faces = faces[:, ::-1] if turned else faces
        kinds = np.array([KIND[k] for k in ([kind] * (n - 1) if isinstance(kind, str) else kind)])[strip]
        self.parts.append(
            {
                "points": points.reshape(-1, 3),
                "normals": normals.reshape(-1, 3),
                "triangles": faces[solid],
                "uv": np.asarray(uv, float).reshape(-1, 2),
                "kind": kinds[solid],
                "weights": weights.reshape(n * m, -1),
            }
        )
        return self

    @staticmethod
    def metres(points, close):
        """How far around from the front, and how high, both in metres; a closed ring starts at the back."""
        ring = np.concatenate([points, points[:, :1]], 1) if close else points
        gone = np.concatenate(
            [np.zeros((len(ring), 1)), np.cumsum(np.linalg.norm(np.diff(ring, axis=1), axis=2), 1)], 1
        )
        return np.stack([gone - gone[:, -1:] / 2, ring[..., 1] - 0.9], -1)

    def one(self, bone, count):
        weights = np.zeros((count, len(BONES)))
        weights[:, AT[bone]] = 1
        return weights

    def rope(self, path, thick, kind, weights, close=False, sides=5, rough=0.0, flat=1.0):
        """A round edge along a path: fur, a rolled scarf, a sole."""
        path = np.asarray(path, float)
        ahead = np.roll(path, -1, 0) - np.roll(path, 1, 0) if close else np.gradient(path, axis=0)
        ahead = unit(ahead)
        middle = path.mean(0)
        out = path - middle
        out = unit(out - ahead * (out * ahead).sum(1, keepdims=True))
        side = np.cross(ahead, out)
        thick = np.broadcast_to(np.asarray(thick, float), len(path))
        turn = 2 * PI * np.arange(sides) / sides
        rows = []
        for i, p in enumerate(path):
            r = thick[i] * (1 + rough * np.where((np.arange(sides) + i) % 2, 1, -1))
            rows.append(
                p + np.cos(turn)[:, None] * out[i] * r[:, None] + np.sin(turn)[:, None] * side[i] * r[:, None] * flat
            )
        rows = np.array(rows)
        share = np.repeat(weights[:, None], sides, 1)
        inside = path
        if close:
            rows, share, inside = (np.concatenate([v, v[:1]]) for v in (rows, share, inside))
        around = np.append(0, np.cumsum(np.linalg.norm(np.diff(inside, axis=0), axis=1)))
        uv = np.stack(np.broadcast_arrays(around[:, None], np.arange(sides + 1)[None] * 0.02), -1)
        return self.grid(rows, kind, share.reshape(-1, share.shape[-1]), uv, out=inside)

    def box(self, middle, ahead, up, size, kind, bone):
        """A small block: a blade, a buckle; `size` is how wide, high and long."""
        ahead, up = unit(np.asarray(ahead, float)), unit(np.asarray(up, float))
        axes = np.stack([np.cross(up, ahead), up, ahead])
        for k in range(3):
            i, j = (k + 1) % 3, (k + 2) % 3
            for sign in (-1, 1):
                face = np.zeros((2, 2, 3))
                face[..., k] = sign
                face[..., i], face[..., j] = [[-1, -1], [1, 1]], [[-1, 1], [-1, 1]]
                points = middle + (face * np.asarray(size) / 2) @ axes
                self.grid(points, kind, self.one(bone, 4), close=False, out=np.repeat([middle], 2, 0))
        return self

    def mirror(self, since):
        """The same on the right hand side."""
        swap = [AT[b.replace("L ", "R ", 1) if b.startswith("L ") else b.replace("R ", "L ", 1)] for b in BONES]
        for part in self.parts[since:]:
            self.parts.append(
                {
                    **part,
                    "points": part["points"] * [-1, 1, 1],
                    "normals": part["normals"] * [-1, 1, 1],
                    "triangles": part["triangles"][:, ::-1],
                    "uv": part["uv"] * [-1, 1],
                    "weights": part["weights"][:, swap],
                }
            )
        return self

    def mesh(self):
        ends = np.cumsum([0] + [len(p["points"]) for p in self.parts])
        out = {k: np.concatenate([p[k] for p in self.parts]) for k in ("points", "normals", "uv", "kind", "weights")}
        out["triangles"] = np.concatenate([p["triangles"] + e for p, e in zip(self.parts, ends, strict=False)])
        return out


def evenly(form, n):
    """Angles that step the same distance around the chest, from the back."""
    a = np.linspace(-PI, PI, 361)
    at = form.round(form.shoulder - 0.12, a)
    gone = np.append(0, np.cumsum(np.linalg.norm(np.diff(at, axis=0), axis=1)))
    return np.interp(np.arange(n) / n * gone[-1], gone, a)


def turns(n):
    return 2 * PI * np.arange(n) / n - PI


def hanging(form, points):
    """Weights below the hips, where cloth hangs over both legs."""
    flat = points.reshape(-1, 3)
    near = form.weigh(flat, avoid=ARMS)
    low = ease(form.hip + 0.05, form.hip - 0.2, flat[:, 1]) * 0.88
    side = ease(-0.075, 0.075, flat[:, 0])
    hung = np.zeros_like(near)
    hung[:, AT["Pelvis"]] = 1 - low
    hung[:, AT["L Thigh"]] = low * side
    hung[:, AT["R Thigh"]] = low * (1 - side)
    share = ease(form.hip + 0.1, form.hip - 0.02, flat[:, 1])[:, None]
    return near * (1 - share) + hung * share


def jacket(cloth, hem, wide, collar=0.035, arms=0.02, cuff="trim", puffs=0, waist=0.0, flare=0.0, lining="lining"):
    """The body and the sleeves of a coat; `wide` is how far off the skin at the shoulder, chest and hip."""
    form, fine = cloth.form, cloth.fine
    a = evenly(form, 22 if fine else 10)
    front = (1 + np.cos(a)) / 2

    def off(y):
        shoulder, chest, hip = wide
        up = ease(form.waist, form.shoulder + 0.02, y)
        down = ease(form.waist, form.hip, y)
        beyond = np.maximum(form.hip - y, 0) * flare
        pinch = waist * np.exp(-(((y - form.waist) / 0.07) ** 2))
        return np.where(y > form.waist, chest + (shoulder - chest) * up, chest + (hip - chest) * down) + beyond - pinch

    top = form.neck + collar + 0.012 - 0.022 * front
    base = form.neck - 0.012 - 0.034 * front
    neck = 0.016
    rows = [
        form.round(top - 0.02, a, neck - 0.012),
        form.round(top, a, neck - 0.004),
        form.round(top - 0.006, a, neck + 0.006),
    ]
    kinds = [lining, "coat"]
    rows.append(form.round(base, a, off(form.neck) * 0.6 + 0.004))
    kinds.append("coat")
    arm = form.shoulder - 0.09
    dense = np.linspace(0, 1, 40)[:, None]
    y = base + (arm - base) * dense
    slope = form.round(y, np.broadcast_to(a, y.shape), off(y))
    gone = np.concatenate([np.zeros((1, len(a))), np.cumsum(np.linalg.norm(np.diff(slope, axis=0), axis=2), 0)])
    steps = 5 if fine else 2
    for k in range(1, steps + 1):
        want = [np.interp(gone[-1, c] * k / steps, gone[:, c], y[:, c]) for c in range(len(a))]
        rows.append(form.round(np.array(want), a, off(np.array(want))))
        kinds.append("coat")
    if puffs and fine:
        edges = np.linspace(arm, hem, puffs + 1)
        rows, kinds = rows[:-1], kinds[:-1]
        for low, high in zip(edges[1:], edges[:-1], strict=True):
            rows.append(form.round(high, a, off(high) - 0.006))
            rows.append(form.round((low + high) / 2, a, off((low + high) / 2) + 0.011))
            kinds += ["coat", "coat"]
        rows.append(form.round(hem, a, off(hem) - 0.008))
        kinds.append("coat")
    else:
        for high in np.linspace(arm, hem, (6 if fine else 3) + (hem < form.hip - 0.2))[1:]:
            rows.append(form.round(high, a, off(high)))
            kinds.append("coat")
    rows += [form.round(hem + 0.006, a, off(hem) - 0.018), form.round(hem + 0.05, a, off(hem) - 0.03)]
    kinds += ["lining", "lining"]
    rows = np.array(rows)
    core = np.stack([np.zeros(len(rows)), rows[..., 1].mean(1), form.core(rows[..., 1].mean(1))], 1)
    uv = cloth.metres(rows, True)
    if puffs:
        uv[..., 1] = (uv[..., 1] + 0.9 - hem) / (arm - hem) * puffs / 16
    cloth.grid(rows, kinds, hanging(form, rows), uv, out=core)
    since = len(cloth.parts)
    turn = turns(10 if fine else 6)
    if puffs and fine:
        edges = np.linspace(0.12, 0.93, 7)
        along = [-0.06, 0.03]
        puff = [0, 0.002]
        for low, high in zip(edges[:-1], edges[1:], strict=True):
            along += [low, (low + high) / 2]
            puff += [-0.005, 0.009]
        along += [0.93]
        puff += [-0.006]
    else:
        along = [-0.06, 0.03, 0.14, 0.28, 0.42, 0.53, 0.64, 0.78, 0.92] if fine else [-0.05, 0.2, 0.53, 0.92]
        puff = [0] * len(along)
    along, puff = np.array(along), np.array(puff)
    loose = arms * (1 + 0.25 * np.exp(-(((along - 0.55) / 0.12) ** 2))) + puff
    sleeve = form.tube(form.arm, form.arm_round, along[:, None], turn[None], loose[:, None], (0, 1, 0))
    line, _ = form.arm(along)
    into = ease(0.05, -0.06, along)[:, None, None]
    sleeve = sleeve + (line[:, None] + [-0.03, -0.035, 0] - sleeve) * into * 0.5
    end = [0.925, 0.985, 0.985, 0.95] if fine else [0.93, 0.985, 0.96]
    grow = [0.006, 0.004, -0.004, -0.008] if fine else [0.005, 0.002, -0.008]
    cuffs = form.tube(form.arm, form.arm_round, np.array(end)[:, None], turn[None], np.array(grow)[:, None], (0, 1, 0))
    for rows, kind in ((sleeve, "coat"), (cuffs, [cuff] * (len(end) - 2) + [lining])):
        uv = sleeve_uv(rows)
        if puffs and kind == "coat":
            uv[..., 1] = ((along - 0.12) / 0.81 * 6 / 16 - 0.875)[:, None]
        cloth.grid(rows, kind, form.weigh(rows, want=ARM), uv)
    return cloth.mirror(since)


def sleeve_uv(rows):
    """Around the arm from its top, and down along it."""
    ring = np.concatenate([rows, rows[:, :1]], 1)
    gone = np.concatenate([np.zeros((len(ring), 1)), np.cumsum(np.linalg.norm(np.diff(ring, axis=1), axis=2), 1)], 1)
    around = gone - gone[:, -1:] / 2
    middle = rows.mean(1)
    down = np.append(0, np.cumsum(np.linalg.norm(np.diff(middle, axis=0), axis=1)))
    return np.stack(np.broadcast_arrays(around, down[:, None] * 0.55 - 1), -1)


def hood_down(cloth, off=0.026, fur="fur"):
    """A hood that lies on the back, open at the throat."""
    form, fine = cloth.form, cloth.fine
    n = 15 if fine else 7
    from_back = np.linspace(-2.35, 2.35, n)
    a = PI + from_back
    full = ease(2.4, 0.9, np.abs(from_back))
    z = form.at("Neck")[2]
    out = np.stack([np.sin(a), np.zeros(n), np.cos(a)], 1)
    centre = np.array([0, 0, z])

    def ring(r, y):
        return centre + out * np.broadcast_to(r, n)[:, None] + np.array([0, 1, 0]) * np.broadcast_to(y, n)[:, None]

    neck = form.girth(form.neck, a) + 0.02
    edge = neck + 0.016 + 0.054 * ease(2.1, 0.7, np.abs(from_back))
    high = form.neck + 0.018 + 0.026 * ease(2.3, 1.4, np.abs(from_back)) - 0.02 * ease(1.0, 0.0, np.abs(from_back))
    land = form.neck - 0.045 - 0.1 * full
    ground = form.round(land, a, off + 0.012)
    rows = [
        ring(neck, form.neck - 0.012),
        ring(edge - 0.018, high - 0.004),
        ring(edge, high),
        ring(edge + 0.012 + 0.012 * full, high - 0.03 - 0.02 * full),
        ground * 0.5 + ring(edge + 0.02 * full, high - 0.07 * full - 0.03) * 0.5,
        ground,
    ]
    rows = np.array(rows)
    weights = form.weigh(rows, avoid=ARMS)
    inside = np.stack([np.zeros(6), [form.neck, form.neck - 0.02, *[form.neck - 0.06] * 4], np.full(6, z)], 1)
    cloth.grid(rows, ["lining", "lining", "coat", "coat", "coat"], weights, close=False, out=inside)
    path = ring(edge - 0.004, high + 0.004)
    thick = 0.021 * (0.55 + 0.45 * ease(2.4, 1.7, np.abs(from_back)))
    return cloth.rope(path, thick, fur, form.weigh(path, avoid=ARMS), sides=5 if fine else 3, rough=0.16)


def hood_up(cloth, fur="fur"):
    """A hood over the head with an edge around the face."""
    form, fine = cloth.form, cloth.fine
    n = 16 if fine else 8
    size = 1.0 if form.gender == "m" else 0.965
    turn = 2 * PI * np.arange(n) / n
    eye = form.eye * [0, 1, 1]
    deep = [(0.0, 0.1, 0.134, -0.012), (0.06, 0.116, 0.147, -0.004), (0.13, 0.121, 0.15, -0.002)]
    deep += [(0.195, 0.108, 0.135, -0.008), (0.238, 0.07, 0.09, -0.016), (0.252, 0.0, 0.0, -0.02)]
    deep = deep if fine else [deep[0], deep[2], deep[4], deep[5]]
    rows = []
    for back, wide, tall, up in deep:
        lean = 0.012 * np.sin(turn) * (1 - back / 0.25)
        at = np.stack([np.cos(turn) * wide, np.sin(turn) * tall + up, 0.034 - back + lean], 1) * size
        rows.append(eye + at)
    rows = np.array(rows)
    high = ease(form.eye[1] - 0.17, form.eye[1] - 0.09, rows[..., 1]).reshape(-1, 1)
    weights = form.weigh(rows, avoid=ARMS) * (1 - high) + cloth.one("Head", rows.shape[0] * n) * high
    middle = eye - [0, 0, 0.09]
    cloth.grid(rows, "coat", weights, out=np.repeat(middle[None], len(rows), 0))
    if fine:
        lined = middle + (rows - middle) * 0.94
        cloth.grid(lined, "lining", weights, out=np.repeat(middle[None], len(rows), 0), inner=True)
    path = rows[0] * [1, 1, 1] + [0, 0, 0.004]
    share = weights.reshape(len(rows), n, -1)[0]
    return cloth.rope(path, 0.023 * size, fur, share, close=True, sides=5 if fine else 3, rough=0.18)


def skull(form):
    """The shape of a bald head around the eyes, for hats."""
    if not hasattr(skull, "bald"):
        who = body("m012")
        skin = tree(who, who["part"] == "head")
        rows = np.arange(-0.02, 0.112, 0.008)
        turn = 2 * PI * np.arange(48) / 48
        centre = who["eye"] * [0, 1, 1] - [0, 0, 0.088]
        table = [
            [reach([skin], centre + [0, y, 0], np.array([np.sin(a), 0, np.cos(a)]), 0.3) for a in turn] for y in rows
        ]
        skull.bald = (
            rows,
            ndimage.gaussian_filter(np.nan_to_num(np.array(table), nan=0.02), (0.6, 2), mode=("nearest", "wrap")),
        )
    rows, table = skull.bald
    size = 1.0 if form.gender == "m" else 0.955

    def at(y, a, out):
        y, a, out = np.broadcast_arrays(np.asarray(y, float), np.asarray(a, float), np.asarray(out, float))
        row = np.clip((y / size - rows[0]) / 0.008, 0, len(rows) - 1)
        wide = np.pad(table, ((0, 0), (0, 1)), mode="wrap")
        r = ndimage.map_coordinates(wide, [row, (a / (2 * PI) * 48) % 48], order=1, mode="nearest") * size + out
        return form.eye * [0, 1, 1] + np.stack([np.sin(a) * r, y, np.cos(a) * r - 0.088 * size], -1)

    return at, 0.112 * size


def beanie(cloth):
    """A knitted cap that sits close to the head, with a narrow fold."""
    form, fine = cloth.form, cloth.fine
    at, top = skull(form)
    n = 16 if fine else 8
    a = 2 * PI * np.arange(n) / n
    low = 0.03 - 0.03 * (1 - np.cos(a)) / 2 - 0.012 * np.sin(a) ** 2
    rows = [at(low + 0.004, a, 0.002), at(low, a, 0.009), at(low + 0.034, a, 0.013), at(low + 0.036, a, 0.009)]
    for y in (0.082, 0.1) if fine else (0.096,):
        rows.append(at(y * top / 0.112, a, 0.01))
    middle = form.eye * [0, 1, 1] - [0, 0, 0.096]
    edge = rows[-1]
    for shrink, y in ((0.72, 0.124), (0.38, 0.136)) if fine else ((0.5, 0.132),):
        ring = middle + (edge - middle) * [shrink, 0, shrink]
        ring[:, 1] = form.eye[1] + y * top / 0.112
        rows.append(ring)
    rows.append(np.repeat((middle * [0, 0, 1] + [0, form.eye[1] + 0.139 * top / 0.112, 0])[None], n, 0))
    rows = np.array(rows) if fine else np.array(rows[1:])
    high = np.linspace(0, 0.3, len(rows))
    uv = np.stack(np.broadcast_arrays(np.append(a, 2 * PI)[None] * 0.09, high[:, None]), -1)
    inside = np.repeat((middle + [0, 0.03, 0])[None], len(rows), 0)
    return cloth.grid(rows, "hat", cloth.one("Head", rows.shape[0] * n), uv, out=inside)


def tuque(cloth):
    """A taller knitted hat with a wide fold and a ball on top."""
    form, fine = cloth.form, cloth.fine
    at, top = skull(form)
    n = 16 if fine else 8
    a = 2 * PI * np.arange(n) / n
    low = 0.034 - 0.024 * (1 - np.cos(a)) / 2 - 0.008 * np.sin(a) ** 2
    band = 0.05
    rows = [at(low + 0.004, a, 0.004), at(low, a, 0.015), at(low + band * 0.5, a, 0.019), at(low + band, a, 0.017)]
    rows.append(at(low + band - 0.002, a, 0.01))
    crown = form.eye[1] + top + 0.028
    edge = at(low + band, a, 0.01)
    middle = form.eye * [0, 1, 1] - [0, 0, 0.098]
    for t in (0.3, 0.58, 0.82, 0.96) if fine else (0.5, 0.88):
        rise = np.sin(t * PI / 2)
        shrink = np.cos(t * PI / 2) ** 0.8
        ring = middle + (edge - middle) * [shrink, 0, shrink]
        ring[:, 1] = edge[:, 1] + (crown - edge[:, 1]) * rise
        ring[:, 2] -= 0.014 * t
        rows.append(ring)
    tip = np.array([0, crown + 0.002, middle[2] - 0.016])
    rows.append(np.repeat(tip[None], n, 0) + (rows[-1] - tip) * 0.02)
    rows = np.array(rows) if fine else np.array([rows[1], rows[3], *rows[5:]])
    weights = cloth.one("Head", rows.shape[0] * n)
    inside = np.repeat((middle + [0, 0.03, 0])[None], len(rows), 0)
    uv = np.stack(np.broadcast_arrays(np.append(a, 2 * PI)[None] * 0.09, np.linspace(0, 0.3, len(rows))[:, None]), -1)
    cloth.grid(rows, "hat", weights, uv, out=inside)
    turn = 2 * PI * np.arange(7 if fine else 4) / (7 if fine else 4)
    ball = tip + [0, 0.02, 0]
    puff = []
    for k, up in enumerate((-1.3, -0.6, 0.1, 0.8, 1.45) if fine else (-1.0, 0.3, 1.4)):
        r = 0.031 * (1 + 0.1 * np.where((np.arange(len(turn)) + k) % 2, 1, -1))
        puff.append(ball + np.stack([np.cos(up) * np.sin(turn) * r, np.sin(up) * r, np.cos(up) * np.cos(turn) * r], 1))
    share = cloth.one("Head", len(puff) * len(turn))
    return cloth.grid(np.array(puff), "fur", share, out=np.repeat(ball[None], len(puff), 0))


def scarf(cloth, off=0.03):
    form, fine = cloth.form, cloth.fine
    n = 14 if fine else 8
    a = 2 * PI * np.arange(n) / n
    z = form.at("Neck")[2]
    wraps = ((0.0, 0.052, 0.027, 0.3), (0.034, 0.036, 0.021, 2.4)) if fine else ((0.008, 0.05, 0.031, 0.3),)
    for up, out, thick, turn in wraps:
        r = form.girth(form.neck + 0.005, a) * 0.55 + out + 0.006 * np.sin(2 * a + turn)
        y = form.neck + 0.006 + up - 0.036 * np.cos(a) + 0.007 * np.sin(3 * a + turn)
        path = np.stack([np.sin(a) * r, y, z + np.cos(a) * r], 1)
        width = thick * (1 + 0.16 * np.sin(2 * a + 1.3 * turn))
        cloth.rope(path, width, "scarf", form.weigh(path, avoid=ARMS), close=True, sides=6 if fine else 4, flat=1.3)
    steps = np.linspace(form.neck - 0.045, form.neck - 0.4, 7 if fine else 3)
    for x, wide, low in ((0.055, 0.062, 0.0), (-0.02, 0.055, 0.1)) if fine else ((0.05, 0.06, 0.0),):
        rows = []
        for y in steps:
            y = y + low * (steps[0] - y) / (steps[0] - steps[-1])
            side = np.array([-1, -0.33, 0.33, 1])
            here = x + side * wide + 0.02 * (steps[0] - y)
            line = form.round(y, np.arctan2(here, 0.11), off + (0.026 if x > 0 else 0.018) + 0.003 * np.cos(side * 5))
            line[:, 0] = here
            rows.append(line)
        rows = np.array(rows)
        core = np.stack([rows[..., 0].mean(1), rows[..., 1].mean(1), np.full(len(rows), -0.05)], 1)
        uv = np.stack(np.broadcast_arrays(np.linspace(0, 0.14, 4)[None], (rows[:, :, 1] - rows[-1, 0, 1])), -1)
        cloth.grid(rows, "scarf", form.weigh(rows, avoid=ARMS), uv, close=False, out=core)
    return cloth


def legs(cloth, loose, low, kind="leg", knee=0.0, foot=0.0):
    """Two trouser legs from the hips down to `low` metres above the ground."""
    form, fine = cloth.form, cloth.fine
    turn = turns(12 if fine else 6)
    high = form.at("L Thigh")[1]
    end = (high - low) / (high - form.ankle)
    along = (
        np.array([0.0, 0.1, 0.22, 0.36, 0.47, 0.54, 0.66, 0.8, 0.92, 1.0] if fine else [0.0, 0.3, 0.54, 0.8, 1.0]) * end
    )
    out = loose + knee * np.exp(-(((along / end - 0.5) / 0.05) ** 2)) + foot * ease(0.55, 1, along / end)
    out[0] -= 0.004
    rows = form.tube(form.leg, form.leg_round, along[:, None], turn[None], out[:, None], (0, 0, 1))
    inner = np.maximum(rows[..., 0], 0.004)
    rows[..., 0] = np.where(along[:, None] < 0.4, inner, rows[..., 0])
    last = rows[-1:]
    middle = last.mean(1, keepdims=True)
    rows = np.concatenate([rows, middle + (last - middle) * 0.88 + [0, 0.004, 0]])
    since = len(cloth.parts)
    cloth.grid(rows, [kind] * (len(rows) - 2) + ["lining"], form.weigh(rows, want=LEG))
    return cloth.mirror(since)


def boots(cloth, top=0.255, cuff="fur", sole="dark", upper="shoe", loose=0.006, blade=False):
    form, fine = cloth.form, cloth.fine
    around = [-180, -138, -100, -70, -45, -26, -9, 9, 26, 45, 70, 100, 138] if fine else [-180, -100, -22, 22, 100]
    a = np.radians(np.array(around, float))
    n = len(a)

    def ring(y, out, sink=0.0):
        """Rings that are shoe shaped at the ground and shin shaped above the ankle."""
        shift = ease(0.07, 0.15, y)
        shoe = form.shoe(max(y, 0.012) if y < 0.1 else 0.1, a, out)
        s = (form.hip - y) / (form.hip - form.ankle)
        shin = form.tube(form.leg, form.leg_round, np.full(n, min(s, 1.0)), a, out, (0, 0, 1))
        both = shoe * (1 - shift) + shin * shift
        both[:, 1] = y - sink
        return both

    rows = [
        ring(0.0, loose - 0.006),
        ring(0.004, loose + 0.004),
        ring(0.026, loose + 0.004),
        ring(0.027, loose - 0.002),
    ]
    kinds = [sole, sole, sole]
    levels = [0.05, 0.075, 0.105, 0.15, 0.21] if fine else [0.07, 0.13]
    for y in levels:
        rows.append(ring(y, loose + 0.004 * ease(0.1, 0.2, y)))
        kinds.append(upper)
    rows.append(ring(top - 0.035, loose + 0.006))
    kinds.append(upper)
    rows += [
        ring(top - 0.033, loose + 0.014),
        ring(top, loose + 0.016),
        ring(top + 0.002, loose + 0.004),
        ring(top - 0.03, loose - 0.004),
    ]
    kinds += [cuff, cuff, cuff, "lining"]
    if not fine:
        keep = [0, 2, 4, 5, 6, 8, 9]
        rows, kinds = [rows[k] for k in keep], [sole, upper, upper, upper, cuff, cuff]
    rows = np.array(rows)
    since = len(cloth.parts)
    core = np.array([[r[:, 0].mean(), r[:, 1].mean(), r[:, 2].mean()] for r in rows])
    cloth.grid(rows, kinds, form.weigh(rows, want=LEG), out=core)
    if blade:
        turn = form.angle[form.foot_round[2] > form.foot_round[2].max() * 0.93]
        way = np.arctan2(np.sin(turn).mean(), np.cos(turn).mean())
        ahead = np.array([np.sin(way), 0, np.cos(way)])
        middle = np.array([rows[1][:, 0].mean(), 0, rows[1][:, 2].mean()])
        long = np.ptp(rows[1] @ ahead)
        cloth.box(
            middle - [0, 0.038, 0] + ahead * 0.005, ahead, (0, 1, 0), (0.005, 0.034, long * 1.02), "metal", "L Foot"
        )
        for at in (-0.3, 0.27) if fine else ():
            cloth.box(
                middle - [0, 0.014, 0] + ahead * long * at,
                ahead,
                (0, 1, 0),
                (0.026, 0.032, long * 0.26),
                "band",
                "L Foot",
            )
    return cloth.mirror(since)


def pack(cloth):
    """A day pack: the bag, its pocket, and two straps over the shoulders."""
    form, fine = cloth.form, cloth.fine
    n = 12 if fine else 6
    turn = turns(n)
    c, s = np.cos(turn), np.sin(turn)
    square = np.stack([np.sign(s) * np.abs(s) ** 0.55, np.sign(c) * np.abs(c) ** 0.55], 1)
    foot, head = form.waist - 0.07, form.shoulder + 0.035

    def bag(low, high, wide, deep, gap, steps):
        rows = []
        for t in steps:
            y = low + (high - low) * t
            full = np.sqrt(np.maximum(1 - np.abs(2 * t - 1) ** 5, 0)) * (1 - 0.16 * t)
            against = form.core(y) - form.girth(y, np.array([PI]))[0] - 0.012 - gap
            half = deep * (0.45 + 0.55 * full) * (1 - 0.3 * t) / 2
            rows.append(
                np.stack([square[:, 0] * wide / 2 * full, np.full(n, y), against - half + square[:, 1] * half], 1)
            )
        rows = np.array(rows)
        out = np.repeat(rows.mean((0, 1))[None], len(rows), 0)
        cloth.grid(rows, "bag", cloth.one("Spine2", len(rows) * n), out=out)

    bag(foot, head, 0.3, 0.17, 0.0, (0, 0.02, 0.1, 0.35, 0.65, 0.88, 0.97, 1) if fine else (0, 0.08, 0.6, 1))
    if fine:
        bag(foot + 0.04, foot + 0.24, 0.22, 0.09, 0.105, (0, 0.05, 0.3, 0.8, 0.96, 1))

    def across(y, x, front):
        a = np.linspace(0, PI / 2, 60)
        a = a if front else PI - a
        wide = np.sin(a) * form.girth(y, a)
        return a[np.argmax(wide >= x)] if (wide >= x).any() else None

    def spot(y, a):
        return form.round(np.array([y]), np.array([a]), 0.012)[0]

    path = []
    rise = np.linspace(form.shoulder - 0.03, form.neck + 0.02, 40)
    for front, heights in (
        (False, rise),
        (True, np.append(rise[::-1], np.linspace(form.shoulder - 0.05, form.waist + 0.16, 5))),
    ):
        for y in heights:
            x = 0.082 + 0.03 * ease(form.shoulder, form.shoulder - 0.16, y) * front
            a = across(y, x, front)
            if a is not None:
                path.append(spot(y, a))
    low = form.waist + 0.1
    path += [spot(low - 0.02 * k, a) for k, a in enumerate(np.radians([62, 90, 125, 150]))]
    path = np.array(path)
    gone = np.append(0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1)))
    want = np.linspace(0, gone[-1], 14 if fine else 6)
    path = np.stack([np.interp(want, gone, path[:, k]) for k in range(3)], 1)
    ahead = unit(np.gradient(path, axis=0))
    core = np.stack([np.zeros(len(path)), path[:, 1] - 0.03, form.core(path[:, 1])], 1)
    side = unit(np.cross(ahead, path - core))
    rows = path[:, None] + side[:, None] * (np.array([-1, 1]) * 0.021)[None, :, None]
    since = len(cloth.parts)
    cloth.grid(rows, "bag", form.weigh(rows, avoid=ARMS), close=False, out=core)
    return cloth.mirror(since)


def mittens(cloth):
    form, fine = cloth.form, cloth.fine
    who = form.bodies[2 if form.gender == "w" else 0]
    hand = who["weights"][:, AT["L Hand"]] > 0.6
    thumb = who["thumb"] > 0.5
    wrist = form.at("L Hand")
    fingers = who["points"][hand & ~thumb]
    ahead = unit(fingers[np.argsort(np.linalg.norm(fingers - wrist, axis=1))[-30:]].mean(0) - wrist)
    away = fingers - wrist
    flat = away - (away @ ahead)[:, None] * ahead
    _, _, axes = np.linalg.svd(flat - flat.mean(0), full_matrices=False)
    wide, thin = axes[0], np.cross(ahead, axes[0])
    long = (away @ ahead).max()
    n = 9 if fine else 5
    turn = 2 * PI * np.arange(n) / n
    rows, cores = [], []
    for t in (-0.32, -0.12, 0.02, 0.3, 0.62, 0.88, 1.03) if fine else (-0.25, 0.1, 0.6, 1.02):
        near = np.abs(away @ ahead - np.clip(t, 0.1, 0.92) * long) < 0.022
        slab = away[near]
        w, h = slab @ wide, slab @ thin
        middle = (
            wrist
            + ahead * t * long
            + wide * (w.max() + w.min()) / 2 * ease(-0.3, 0.3, t)
            + thin * (h.max() + h.min()) / 2 * ease(-0.3, 0.3, t)
        )
        rw, rh = max((w.max() - w.min()) / 2, 0.034) + 0.009, max((h.max() - h.min()) / 2, 0.018) + 0.009
        if t < 0.05:
            rw, rh = 0.043, 0.04
        close = {0.88: 0.8, 1.03: 0.2, 1.02: 0.35}.get(t, 1)
        rows.append(middle + np.cos(turn)[:, None] * wide * rw * close + np.sin(turn)[:, None] * thin * rh * close)
        cores.append(middle)
    rows = np.array(rows)
    since = len(cloth.parts)
    kinds = ["trim", *["glove"] * (len(rows) - 2)] if fine else "glove"
    cloth.grid(rows, kinds, cloth.one("L Hand", rows.shape[0] * n), out=cores)
    if fine:
        tip = who["points"][hand & thumb]
        far = np.linalg.norm(tip - wrist, axis=1)
        start, stop = tip[far < np.quantile(far, 0.25)].mean(0), tip[far > np.quantile(far, 0.9)].mean(0)
        line = unit(stop - start)
        side = unit(np.cross(line, thin))
        up = np.cross(line, side)
        turn = 2 * PI * np.arange(6) / 6
        rows = np.array(
            [
                start + (stop - start) * t + (np.cos(turn)[:, None] * side + np.sin(turn)[:, None] * up) * r
                for t, r in ((0, 0.024), (0.55, 0.021), (1.0, 0.016), (1.18, 0.004))
            ]
        )
        cloth.grid(rows, "glove", cloth.one("L Hand", 24))
    return cloth.mirror(since)


WARDROBE = {
    "outer": {
        "parka": lambda c: jacket(c, c.form.hip - 0.17, (0.02, 0.034, 0.036), waist=0.012, flare=0.12, arms=0.024),
        "puffer": lambda c: jacket(c, c.form.hip - 0.02, (0.017, 0.029, 0.027), collar=0.045, arms=0.02, puffs=6),
        "coat": lambda c: jacket(
            c, c.form.knee + 0.06, (0.014, 0.02, 0.026), waist=0.004, flare=0.13, arms=0.014, cuff="coat"
        ),
    },
    "legs": {
        "trousers": lambda c: legs(c, 0.007, 0.05),
        "snow": lambda c: legs(c, 0.02, 0.07, knee=0.006, foot=0.004),
    },
    "feet": {
        "boots": boots,
        "low": lambda c: boots(c, top=0.15, cuff="shoe", loose=0.004),
        "skates": lambda c: boots(c, cuff="shoe", blade=True),
    },
    "hands": {"mittens": mittens},
    "head": {
        "tuque": tuque,
        "beanie": beanie,
        "hood": hood_up,
    },
    "neck": {"scarf": scarf, "hood": hood_down},
    "back": {"pack": pack},
}


def shaded(mesh, body):
    """How much sky a point sees, past the garment itself and the body in it."""
    count = len(mesh["points"])
    points = np.concatenate([mesh["points"], body["points"]])
    triangles = np.concatenate([mesh["triangles"], body["triangles"] + count])
    skin = BVHTree.FromPolygons([Vector(p) for p in points], [tuple(map(int, t)) for t in triangles])
    ways = rocketbox.around(48)
    out = np.zeros(count)
    for i, (p, n) in enumerate(zip(mesh["points"], mesh["normals"], strict=True)):
        front = ways @ n
        rays = front > 0.08
        start = Vector(p + n * 0.006)
        free = [skin.ray_cast(start, Vector(d), 0.45)[0] is None for d in ways[rays]]
        out[i] = np.dot(free, front[rays]) / front[rays].sum()
    return out


def words(mesh):
    """Two metres in 12 bits for each of u and v, then the kind and the shade in four bits each."""
    at = np.clip(np.round((mesh["uv"][mesh["triangles"]] / 2 + 0.5) * 4095), 0, 4095).astype(np.uint32)
    shade = np.clip(np.round(mesh["shade"][mesh["triangles"]] * 15), 0, 15).astype(np.uint32)
    kind = np.repeat(mesh["kind"][:, None], 3, 1).astype(np.uint32)
    return (at[..., 0] | at[..., 1] << 12 | kind << 24 | shade << 28).reshape(-1)


def write():
    forms = {g: Form(g) for g in "wm"}
    store, slots, made = Pack(), {}, {}
    for slot, garments in WARDROBE.items():
        for name, cut in garments.items():
            for g, form in forms.items():
                body = form.bodies[2 if g == "w" else 6]
                for level in range(2):
                    mesh = cut(Cloth(form, level == 0)).mesh()
                    mesh["shade"] = shaded(mesh, body)
                    made[slot, name, g, level] = mesh
    every = np.concatenate([m["points"] for m in made.values()])
    low, size = every.min(0) - 0.01, np.ptp(every, 0) + 0.02
    for slot, garments in WARDROBE.items():
        slots[slot] = []
        for name in garments:
            item = {"name": name}
            for g in "wm":
                item[g] = []
                for level in range(2):
                    mesh = made[slot, name, g, level]
                    vertices, index = packed({**mesh, "word": words(mesh)}, low, size)
                    item[g].append({"vertices": store.put(vertices), "index": store.put(index)})
            slots[slot].append(item)
            print(slot, name, [len(made[slot, name, g, k]["triangles"]) for g in "wm" for k in range(2)])
    limbs = {
        g: {
            n: form.at(b).round(4).tolist()
            for n, b in (
                ("shoulder", "L UpperArm"),
                ("elbow", "L Forearm"),
                ("wrist", "L Hand"),
                ("hip", "L Thigh"),
                ("knee", "L Calf"),
                ("ankle", "L Foot"),
                ("neck", "Neck"),
            )
        }
        for g, form in forms.items()
    }
    for g, form in forms.items():
        limbs[g]["eye"] = form.eye.round(4).tolist()
    hems = {
        name: [round(float(made["outer", name, g, 0]["points"][:, 1].min()), 3) for g in "wm"]
        for name in WARDROBE["outer"]
    }
    head = {"kinds": KINDS, "low": low.tolist(), "size": size.tolist(), "limbs": limbs, "hems": hems, "slots": slots}
    text = json.dumps(head, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    OUT.write_bytes(struct.pack("<I", len(text)) + text + b"".join(store.parts))
    print(OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    sys.path[:] = [p for p in sys.path if "/bpy/" not in p]
    write()
