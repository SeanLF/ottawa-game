"""Twenty people from Microsoft Rocketbox for the page: site/models/people.bin and two pictures."""

import json
import struct
import sys
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context

import dress
import motion
import numpy as np
import rocketbox
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from motion import AT, BONES, CANE, PARENT, spun, times
from parts import Parts
from PIL import Image
from shape import borrow_normals, join, pack, smooth_normals, thin, unit

OUT = rocketbox.ROOT / "site" / "models"
TILE, COLUMNS, ROWS = 512, 5, 4
WIDE, HIGH = TILE * COLUMNS, (TILE + TILE // 2) * ROWS
FULL, MID, FAR = 3600, 700, 200
EXTRA = ["Hair", "Hat", "Scarf", "Prop", "Wheel L", "Wheel R", "Caster L", "Caster R"]
ALIAS = {"Hair": "Head", "Hat": "Head", "Scarf": "Spine2"}
ALL = BONES + EXTRA
BONE = {name: i for i, name in enumerate(ALL)}
DARK, WARM, FAIR, GREY = (
    ("black", "dark"),
    ("dark", "brown", "chestnut"),
    ("brown", "blond", "fair", "auburn"),
    ("grey",),
)
CAST = [
    {"name": "Adults/Female_Adult_01", "code": "f001", "bare": ["arm"], "hair": FAIR},
    {"name": "Adults/Female_Adult_06", "code": "f202", "cover": True},
    {"name": "Adults/Female_Adult_09", "code": "f009", "hair": (*WARM, "grey"), "old": True},
    {"name": "Adults/Female_Adult_12", "code": "f012", "bare": ["leg"], "hair": WARM},
    {"name": "Adults/Female_Adult_14", "code": "f017", "hair": WARM, "with": "chair"},
    {"name": "Adults/Female_Adult_17", "code": "f006", "bare": ["arm"], "hair": FAIR},
    {"name": "Professions/Business_Female_01", "code": "f014", "hair": DARK},
    {"name": "Professions/Business_Female_02", "code": "f015", "hair": (*GREY, "white"), "old": True},
    {"name": "Adults/Male_Adult_01", "code": "m002", "bare": ["arm", "leg"], "hair": WARM},
    {"name": "Adults/Male_Adult_03", "code": "m004", "hair": (*GREY, "white"), "old": True, "with": "chair"},
    {"name": "Adults/Male_Adult_04", "code": "m006", "hair": DARK, "with": "cane"},
    {"name": "Adults/Male_Adult_05", "code": "m009", "hair": (*GREY, "dark"), "old": True},
    {"name": "Adults/Male_Adult_10", "code": "m024", "hair": DARK},
    {"name": "Adults/Male_Adult_12", "code": "m007", "hair": DARK},
    {"name": "Adults/Male_Adult_14", "code": "m012", "hair": (*WARM, "grey"), "old": True},
    {"name": "Adults/Male_Adult_17", "code": "m022", "hair": DARK, "cloth": "#0b3f94"},
    {"name": "Children/Female_Child_01", "code": "cf001", "bare": ["arm"], "hair": FAIR},
    {"name": "Children/Female_Child_02", "code": "cf011", "cover": True},
    {"name": "Children/Male_Child_01", "code": "cm001", "hair": WARM},
    {"name": "Children/Male_Child_02", "code": "cm012", "bare": ["arm", "leg"], "hair": DARK},
]
SWATCH = {
    "rubber": "#1b1c1f",
    "metal": "#aab0b6",
    "frame": "#1f6b5e",
    "cloth": "#24272d",
    "white": "#f1efe8",
    "red": "#c4262a",
    "grip": "#101113",
    "reflector": "#e8c33a",
}


def rgb(text):
    return np.array([int(text[i : i + 2], 16) / 255 for i in (1, 3, 5)])


def swatch_uv(name):
    index = next(i for i, p in enumerate(CAST) if p["code"] == "cf001")
    x = (index % COLUMNS) * TILE + TILE // 2 + 32 * list(SWATCH).index(name) + 16
    y = (index // COLUMNS) * (TILE + TILE // 2) + TILE + 16
    return x / WIDE, y / HIGH


def material(avatar, name):
    return next((k for k, m in enumerate(avatar["materials"]) if m.endswith(name)), None)


def merged(avatar):
    bones = list(avatar["bones"])
    out = np.zeros((len(avatar["points"]), len(ALL)))
    for i in range(len(bones)):
        j = i
        while bones[j] not in AT:
            j = avatar["parent"][j]
        out[:, AT[bones[j]]] += avatar["weights"][:, i]
    return out


def relaxed(avatar, gender):
    """Hands at rest curl a little; the avatars are drawn with theirs spread."""
    source = rocketbox.clip(f"{gender}_idle_neutral_01")
    names, bones = list(source["bones"]), list(avatar["bones"])
    points, joints, turns = avatar["points"].copy(), avatar["joints"], avatar["turns"]
    for side in "LR":
        hand = bones.index(f"{side} Hand")
        chain = [i for i, b in enumerate(bones) if b.startswith(f"{side} Finger")]
        moved, at = {hand: np.array([0, 0, 0, 1.0])}, {hand: joints[hand]}
        free = times(turns[hand], motion.back(source["turns"][0, names.index(f"{side} Hand")]))
        for i in chain:
            parent = avatar["parent"][i]
            at[i] = at[parent] + spun(moved[parent], joints[i] - joints[parent])
            moved[i] = times(times(free, source["turns"][0, names.index(bones[i])]), motion.back(turns[i]))
        share = avatar["weights"][:, chain]
        shift = sum(
            share[:, [k]] * (spun(moved[i], avatar["points"] - joints[i]) + at[i] - avatar["points"])
            for k, i in enumerate(chain)
        )
        points += shift
    return points


def tile_uv(index, part, uv):
    x, y = (index % COLUMNS) * TILE, (index // COLUMNS) * (TILE + TILE // 2)
    size = TILE if part == 0 else TILE // 2
    x, y = x + (TILE // 2 if part == 2 else 0), y + (TILE if part else 0)
    return (np.clip(uv, 0.002, 0.998) * size + [x, y]) / [WIDE, HIGH]


def texture(person, code, kind):
    folder, name = person["name"].split("/")
    return rocketbox.fetch(f"Avatars/{folder}/{name}/Textures", f"{code}_{kind}_color.tga")


def body_skin(person, avatar, weights):
    pick = avatar["material"] == material(avatar, "body")
    triangles, uv = avatar["triangles"][pick], avatar["uv"][pick]
    island = dress.islands(triangles, uv)
    values = np.concatenate(
        [avatar["points"][triangles], weights[triangles], np.repeat(island[:, None, None], 3, 1)], 2
    )
    at, hit = dress.raster(uv, values, TILE)
    place, bone, isle = at[..., :3], at[..., 3:-1].argmax(-1), np.round(at[..., -1]).astype(int)
    colour, _ = dress.picture(texture(person, person["code"], "body"), TILE, brush=4)
    lab = dress.oklab(colour)
    limb = np.array(
        [
            {"Thigh": 2, "Calf": 2, "Foot": 0, "Toe0": 0, "Hand": 0}.get(b.split(" ")[-1], 1 if b in AT else 0)
            for b in ALL
        ]
    )
    arm = np.isin(bone, [AT[f"{s} {b}"] for s in "LR" for b in ("UpperArm", "Forearm")])
    trunk = (limb[bone] == 1) & ~arm
    sort = np.zeros(hit.shape, int)
    for i in range(island.max() + 1):
        there = hit & (isle == i)
        if there.sum() < 40:
            continue
        kind = np.bincount(limb[bone[there]], minlength=3).argmax()
        sort[there] = 3 if kind == 1 and arm[there].mean() > 0.8 else kind
    for part, group in (("arm", (1, 3)), ("leg", (2,))):
        if part not in person.get("bare", ()):
            continue
        for side in "LR":
            first, last = ("UpperArm", "Hand") if part == "arm" else ("Thigh", "Foot")
            root, end = person["joints"][AT[f"{side} {first}"]], person["joints"][AT[f"{side} {last}"]]
            bones = [AT[f"{side} {b}"] for b in (("UpperArm", "Forearm") if part == "arm" else ("Thigh", "Calf"))]
            there = hit & np.isin(sort, group) & np.isin(bone, bones)
            along = (place - root) @ unit(end - root)
            edge = dress.cut(along[there], lab[there])
            sort[there & (along > edge)] = 0
            sort[(bone == AT[f"{side} {last}"]) & np.isin(sort, group)] = 0
    share = np.zeros((*hit.shape, 2))
    core = np.median(lab[(sort == 1) & trunk], 0)
    if "cloth" in person:
        core = dress.oklab(rgb(person["cloth"]))
    sleeve = sort == 3
    if sleeve.any() and np.linalg.norm(np.median(lab[sleeve], 0) - core) < 0.12:
        sort[sleeve] = 1
    for k in (1, 2):
        there = sort == k
        middle = np.median(lab[there], 0)
        if k == 1 and "cloth" in person:
            middle = dress.oklab(rgb(person["cloth"]))
        off = np.linalg.norm((lab - middle) * [0.8, 1, 1], axis=-1)
        share[..., k - 1] = there * (1 - dress.soft(*((0.14, 0.24) if k == 1 else (0.27, 0.36)), off))
    for k in range(2):
        colour = dress.dye(colour, share[..., k])
    return dress.bleed(colour, hit), dress.bleed(share, hit)


def head_skin(person, avatar):
    pick = avatar["material"] == material(avatar, "head")
    triangles, uv = avatar["triangles"][pick], avatar["uv"][pick]
    bones = list(avatar["bones"])
    inner = avatar["weights"][:, [bones.index(b) for b in ("REye", "LEye", "MTongue")]].sum(1, keepdims=True)
    size = TILE // 2
    at, hit = dress.raster(uv, np.concatenate([avatar["points"], inner], 1)[triangles], size)
    colour, _ = dress.picture(texture(person, person["code"], "head"), size, brush=2)
    lab = dress.oklab(colour)
    eye = avatar["joints"][bones.index("LEye")]
    x, y, z = np.moveaxis(at[..., :3], -1, 0)
    inside = at[..., 3] > 0.4
    cheek = hit & ~inside & (abs(y - eye[1] + 0.03) < 0.02) & (z > eye[2] - 0.01) & (abs(x) < 0.05)
    crown = hit & ~inside & ((y > eye[1] + 0.085) | ((z < eye[2] - 0.13) & (y > eye[1])))
    flesh, hair = np.median(lab[cheek], 0), np.median(lab[crown], 0)
    near = np.linalg.norm((lab - flesh) * [0.7, 1, 1], axis=-1)
    far = np.linalg.norm((lab - hair) * [0.7, 1, 1], axis=-1)
    throat = (y < eye[1] - 0.1) & (abs(x) < 0.05) & (z > eye[2] - 0.13)
    throat |= (abs(y - eye[1] + 0.066) < 0.014) & (abs(x) < 0.032) & (z > eye[2] - 0.02)
    share = dress.soft(0.35, 0.65, near / (near + far + 1e-6)) * ~inside * ~throat
    if person.get("cover"):
        island = dress.islands(triangles, uv)
        isle = np.round(dress.raster(uv, np.repeat(island[:, None, None], 3, 1).astype(float), size)[0][..., 0])
        for i in range(island.max() + 1):
            there = hit & (isle == i)
            if there.any():
                share[there] = np.linalg.norm(np.median(lab[there], 0) - flesh) > 0.08
        share *= ~inside
    person["skin"] = np.median(dress.to_linear(colour[cheek]), 0).round(4).tolist()
    colour = dress.dye(colour, share * hit, 1.7)
    return dress.bleed(colour, hit), dress.bleed(share[..., None], hit)[..., 0]


def cards_skin(person, avatar):
    size = TILE // 2
    if material(avatar, "opacity") is None:
        return np.zeros((size, size, 3)), np.zeros((size, size))
    colour, alpha = dress.picture(texture(person, person["code"], "opacity"), size, brush=0)
    solid = alpha > 0.5
    colour = dress.bleed(colour, solid)
    return dress.dye(colour, np.ones(solid.shape), 1.9), alpha


def tile(person, avatar, weights):
    half = TILE // 2
    colour, mask = np.zeros((TILE + half, TILE, 3)), np.zeros((TILE + half, TILE, 3))
    colour[:TILE], mask[:TILE, :, :2] = body_skin(person, avatar, weights)
    colour[TILE:, :half], mask[TILE:, :half, 2] = head_skin(person, avatar)
    colour[TILE:, half:], mask[TILE:, half:, 2] = cards_skin(person, avatar)
    if person["code"] == "cf001":
        for k, hex_ in enumerate(SWATCH.values()):
            colour[TILE : TILE + 32, half + 32 * k : half + 32 * k + 32] = rgb(hex_)
            mask[TILE : TILE + 32, half + 32 * k : half + 32 * k + 32, 2] = 1
    return colour, mask


def outer(tree, start, ahead, far=0.5):
    """The outermost skin on a ray that leaves the body at `start`."""
    ahead = unit(ahead)
    at = tree.ray_cast(Vector(start + ahead * far), Vector(-ahead))[0]
    return None if at is None else float(np.dot(np.array(at) - start, ahead))


def hat(tree, eye, centre, sides, rings):
    def brim(a):
        return eye[1] + 0.03 + 0.022 * np.cos(a) - 0.016 * (1 - np.cos(a))

    turns = 2 * np.pi * np.arange(sides) / sides
    crown = outer(tree, np.array([0, eye[1] + 0.03, centre]), np.array([0, 1.0, -0.1])) or 0.12
    ring, coords = [], []
    levels = [(0.0, 0.004), (0.0, 0.017), (0.42, 0.021), (0.44, 0.012)]
    levels += [(0.44 + 0.56 * k / rings, 0.013) for k in range(1, rings)]
    for level, off in levels:
        row = []
        for a in turns:
            low, top = brim(a), eye[1] + 0.03 + crown
            rise = np.clip((level - 0.44) / 0.56, 0, 1)
            height = low + (min(low + 0.055, top) - low) * min(level / 0.44, 1)
            out = np.array([np.sin(a), 0, np.cos(a)])
            axis = np.array([0, height, centre])
            wide = max(outer(tree, axis, out) or 0.09, 0.075)
            point = axis + out * (wide + off)
            if rise:
                angle = rise * np.pi / 2
                point = axis + out * (wide + off) * np.cos(angle)
                point[1] = height + (top + 0.03 - height) * np.sin(angle)
            row.append(point)
        ring.append(row)
        coords.append([(k / sides, 0.02 + 0.9 * level) for k in range(sides)])
    tip = np.mean(ring[-1], 0) + [0, 0.012, 0]
    ring.append([tip] * sides)
    coords.append([(k / sides, 0.95) for k in range(sides)])
    return ring, coords, tip


def scarf(tree, neck, sides, thick):
    ring, coords = [], []
    for k in range(sides):
        a = 2 * np.pi * k / sides
        out = np.array([np.sin(a), 0, np.cos(a)])
        axis = np.array([0, neck[1] + 0.012 - 0.03 * np.cos(a), neck[2] + 0.005])
        wide = min(outer(tree, axis, out, 0.4) or 0.07, 0.105) + 0.014
        turn = 2 * np.pi * np.arange(thick) / thick
        ring.append([axis + out * (wide + 0.022 * np.cos(t)) + np.array([0, 0.036 * np.sin(t), 0]) for t in turn])
        coords.append([(k / sides, j / thick) for j in range(thick)])
    ring.append(ring[0])
    coords.append([(1, j / thick) for j in range(thick)])
    tail = []
    for k in range(5):
        y = neck[1] - 0.03 - 0.075 * k
        x = 0.035 + 0.012 * k
        far = outer(tree, np.array([x, y, neck[2]]), np.array([0, 0, 1.0]), 0.4) or 0.1
        z = neck[2] + far + 0.012
        tail.append([(x - 0.045, y, z), (x + 0.045, y, z), (x + 0.045, y, z + 0.018), (x - 0.045, y, z + 0.018)])
    return ring, coords, tail


def warm_things(person, avatar, points, detail):
    parts = Parts(len(ALL))
    if person.get("cover"):
        return None
    bones = list(avatar["bones"])
    eye, neck = avatar["joints"][bones.index("LEye")], avatar["joints"][bones.index("Neck")]
    head = avatar["material"] == material(avatar, "head")
    every = avatar["material"] != material(avatar, "opacity")
    skull = avatar["triangles"][head]
    near = avatar["weights"][:, bones.index("Neck") :].sum(1) > 0.5
    skull = skull[near[skull].all(1)]
    tree = BVHTree.FromPolygons([Vector(p) for p in points], [tuple(map(int, t)) for t in skull])
    middle = points[np.unique(skull)]
    high = middle[middle[:, 1] > eye[1] + 0.02]
    centre = (high[:, 2].min() + high[:, 2].max()) / 2
    rings, coords, tip = hat(tree, eye, centre, *((14, 4) if detail else (8, 2)))

    def flip(rows):
        return [list(reversed(r)) for r in rows]

    parts.grid(rings, BONE["Hat"], coords)
    if detail:
        ball = [
            [
                tip + 0.034 * np.array([np.cos(b) * np.sin(a), np.sin(b), np.cos(b) * np.cos(a)]) + [0, 0.018, 0]
                for a in 2 * np.pi * np.arange(6) / 6
            ]
            for b in (-1.2, -0.4, 0.5, 1.3)
        ]
        parts.grid(ball, BONE["Hat"], [[(k / 6, 0.99) for k in range(6)]] * 4)
    whole = BVHTree.FromPolygons([Vector(p) for p in points], [tuple(map(int, t)) for t in avatar["triangles"][every]])
    ring, wrap, tail = scarf(whole, neck, *((12, 5) if detail else (8, 3)))
    parts.grid(ring, BONE["Scarf"], wrap)
    parts.grid(flip(tail), BONE["Scarf"], [[(0.1, 0.2 * k)] * 4 for k in range(5)])
    return parts.mesh()


def chair(detail):
    """An everyday chair for someone 1.7 m tall: seat at 0.5 m, wheels 0.61 m, footrest in front."""
    p = Parts(len(ALL))
    uv = {name: swatch_uv(name) for name in SWATCH}
    prop, x, r = BONE["Prop"], 0.235, 0.012
    if detail < 2:
        p.box((0.4, 0.05, 0.4), (0, 0.475, 0.02), prop, uv["cloth"])
        p.box((0.38, 0.34, 0.03), (0, 0.7, -0.2), prop, uv["cloth"], -0.12)

    def line(sign, a, b, name="frame", bone=prop, thick=r):
        a, b = np.array(a) * [sign, 1, 1], np.array(b) * [sign, 1, 1]
        p.tube(a, b, thick, bone, uv[name], 6 if detail == 0 else 3, caps=detail == 0)

    for sign, side in ((1, "L"), (-1, "R")):
        if detail < 2:
            line(sign, (x - 0.03, 0.45, 0.24), (x - 0.03, 0.45, -0.18))
            line(sign, (x - 0.03, 0.45, -0.18), (x - 0.03, 0.92, -0.24))
            line(sign, (x - 0.03, 0.45, 0.24), (x - 0.08, 0.13, 0.4))
            line(sign, (x - 0.03, 0.45, 0.14), (x - 0.02, 0.17, 0.17))
            line(sign, (x - 0.03, 0.45, -0.06), (x + 0.01, 0.305, -0.04))
        wheel, centre = BONE[f"Wheel {side}"], np.array([sign * (x + 0.065), 0.305, -0.04])
        around, thick = ((24, 4), (12, 3), (8, 3))[detail]
        p.ring(centre, 0.292, 0.014, wheel, uv["rubber"], around, thick)
        if detail == 0:
            line(sign, (x - 0.03, 0.92, -0.24), (x - 0.03, 0.9, -0.33), "grip", prop, 0.016)
            p.ring(centre + [sign * 0.03, 0, 0], 0.258, 0.008, wheel, uv["metal"], 18, 3)
            for k in range(12):
                a = np.pi * k / 6
                rim = np.array([0, np.sin(a), np.cos(a)]) * 0.285
                p.tube(centre + [sign * 0.018, 0, 0], centre + rim, 0.0022, wheel, uv["metal"], 3, caps=False)
            p.tube(centre - [0.022, 0, 0], centre + [0.022, 0, 0], 0.028, wheel, uv["metal"], 8)
            p.box((0.006, 0.17, 0.26), (sign * (x + 0.012), 0.55, -0.02), prop, uv["frame"])
        if detail < 2:
            caster = np.array([sign * (x - 0.02), 0.06, 0.15])
            p.ring(caster, 0.046, 0.014, BONE[f"Caster {side}"], uv["rubber"], (10, 6)[detail], 3)
    if detail < 2:
        p.box((0.28, 0.014, 0.13), (0, 0.105, 0.44), prop, uv["frame"], 0.12)
    if detail == 0:
        p.tube((-x, 0.305, -0.04), (x, 0.305, -0.04), 0.012, prop, uv["metal"], 6)
        p.tube((-0.2, 0.42, -0.19), (0.2, 0.42, -0.19), 0.01, prop, uv["frame"], 5)
    return p.mesh()


def cane(detail):
    """A long white cane with a red tip, lying along +z from the hand."""
    p = Parts(len(ALL))
    prop, sides = BONE["Prop"], (7, 3, 3)[detail]
    p.tube((0, 0, -0.1), (0, 0, 0.16), 0.0135, prop, swatch_uv("grip"), sides)
    p.tube((0, 0, 0.16), (0, 0, CANE - 0.3), 0.0085, prop, swatch_uv("white"), sides, 0.007, caps=False)
    p.tube((0, 0, CANE - 0.3), (0, 0, CANE - 0.03), 0.007, prop, swatch_uv("red"), sides, 0.0065, caps=False)
    if detail < 2:
        p.tube((0, 0, CANE - 0.03), (0, 0, CANE), 0.013, prop, swatch_uv("white"), sides, 0.009)
    return p.mesh()


def phone(detail):
    p = Parts(len(ALL))
    if detail == 0:
        p.box((0.075, 0.152, 0.009), (0, 0, 0), BONE["Prop"], swatch_uv("grip"))
    return p.mesh() if detail == 0 else None


THINGS = {"chair": chair, "cane": cane, None: phone}


def solid(person, index, avatar, weights, points):
    """The three meshes of one person: full, middle distance, and the one that only throws a shadow."""
    order = [material(avatar, n) for n in ("body", "head", "opacity", "glasses")]
    part = np.array([order.index(m) for m in avatar["material"]])
    triangles, uv = avatar["triangles"], avatar["uv"].copy()
    for k in range(3):
        uv[part == k] = tile_uv(index, k, uv[part == k])
    uv[part == 3] = swatch_uv("grip")
    normals = smooth_normals(points, triangles)
    head = avatar["joints"][list(avatar["bones"]).index("Head")] + [0, 0.05, 0.01]
    weights = weights.copy()
    cards = np.unique(triangles[part == 2])
    on_head = weights[cards, AT["Head"]] + weights[cards, AT["Neck"]] > 0.5
    round_ = unit(points[cards] - head) * 0.75 + normals[cards] * 0.25
    away = points[cards] * [1, 0, 1] - head * [0, 0, 1]
    flat = normals[cards] * np.where((normals[cards] * away).sum(1, keepdims=True) < 0, -1, 1)
    normals[cards] = unit(np.where(on_head[:, None], round_, flat))
    lone = cards[on_head]
    weights[lone] = 0
    weights[lone, BONE["Hair"]] = 1

    def some(keep):
        used, corner = np.unique(triangles[keep], return_inverse=True)
        return {
            "points": points[used],
            "triangles": corner.reshape(-1, 3),
            "uv": uv[keep],
            "weights": weights[used],
            "tag": part[keep],
        }, normals[used]

    out = []
    room = [0 if person.get("cover") else 178 + 120 + 32, 0 if person.get("cover") else 80 + 48 + 32, 0]
    skin = part != 2
    for level, most in enumerate((FULL, MID, FAR)):
        thing = THINGS[person.get("with")](level)
        budget = most - room[level] - (len(thing["triangles"]) if thing else 0)
        hair = min(int((part == 2).sum()), 420) if level == 0 else 0
        base, _ = some(skin & (part != 3) if level else skin)
        face = base["points"]
        front = np.clip((face[:, 2] - head[2] - 0.02) / 0.05, 0, 1) * (face[:, 1] > head[1] - 0.06)
        slim = thin(base, budget - hair, front * (1, 0.75)[level] if level < 2 else None)
        slim["normals"] = borrow_normals(slim, points, triangles[skin], normals)
        pieces = [slim]
        if hair:
            strands, its = some(part == 2)
            fewer = thin(strands, hair)
            fewer["normals"] = its if fewer is strands else borrow_normals(fewer, points, triangles[part == 2], normals)
            pieces.append(fewer)
        if level < 2:
            warm = warm_things(person, avatar, points, level == 0)
            if warm:
                pieces.append(warm)
        if thing:
            pieces.append(thing)
        out.append(join(*pieces))
    return out


def bent(avatar, skeleton, weights, points, turns, pelvis):
    """Skin in one pose."""
    moved = times(turns, motion.back(skeleton.rest))
    joints = skeleton.follow(moved, pelvis)
    out = np.zeros_like(points)
    for i in range(len(BONES)):
        out += weights[:, [i]] * (spun(moved[i], points - skeleton.joints[i]) + joints[i])
    return out


LOOPS = {
    "m": {
        "idle": ("m_idle_neutral_01", 50, 294, 6),
        "talk": ("m_gestic_talk_neutral_01", 120, 234, 3),
        "phone": ("m_cell_phone_textmessage", 524, 126, 6),
        "sit": ("m_sit_chair_idle_neutral_01", 118, 150, 6),
        "wave": ("m_wave_01", 0, 85, 2),
        "walk": ("m_walk_neutral",),
        "stroll": ("m_walk_stroll_01",),
        "run": ("m_run_neutral",),
    },
    "f": {
        "idle": ("f_idle_neutral_01", 295, 132, 6),
        "talk": ("f_gestic_talk_neutral_01", 328, 252, 3),
        "phone": ("m_cell_phone_textmessage", 524, 126, 6),
        "sit": ("f_sit_chair_idle_neutral_01", 803, 168, 6),
        "wave": ("f_wave_01", 0, 166, 3),
        "walk": ("f_walk_neutral",),
        "stroll": ("f_walk_stroll_01",),
        "run": ("f_run_neutral",),
    },
}


def loops(gender):
    return {
        name: motion.captured(at[0], moving=True) if len(at) == 1 else motion.captured(*at)
        for name, at in LOOPS[gender].items()
    }


def takes(person, avatar, skeleton, weights, points, gender):
    """Every clip of one person, with the hips placed so that this body's soles or seat touch the ground."""
    out, base = {}, loops(gender)
    own = weights[:, : len(BONES)]
    core = np.flatnonzero(own[:, [AT["Pelvis"], AT["L Thigh"], AT["R Thigh"]]].sum(1) > 0.6)
    for name, (clip, size) in base.items():
        scale = skeleton.leg / size
        pelvis = clip.pelvis * scale
        low = []
        for turns, at in zip(clip.turns, pelvis, strict=True):
            skin = bent(avatar, skeleton, own, points, turns, at)
            if name == "sit":
                under = skin[core]
                low.append(max(under[np.abs(under[:, 2] - at[2]) < 0.13][:, 1].min(), at[1] - 0.15 * scale))
            else:
                low.append(skin[:, 1].min())
        low = np.array(low)
        pelvis[:, 1] -= low.min() if name == "run" else low
        out[name] = {"clip": clip, "pelvis": pelvis, "stride": clip.stride * scale}
    seat = float(out["sit"]["pelvis"][:, 1].mean()) - 0.012
    middle = points[(np.abs(points[:, 0]) < 0.03) & (own[:, AT["Pelvis"]] + own[:, AT["Spine"]] > 0.2)]
    saddle = float(skeleton.joints[0][1] - middle[:, 1].min()) - 0.02

    def hands(clip):
        return {"clip": clip, "pelvis": clip.pelvis, "stride": clip.stride}

    if person.get("with") == "chair":
        roll = hands(motion.pushing(skeleton, seat))
        rest = hands(motion.resting(skeleton, seat, out["sit"]["clip"]))
        return {"walk": roll, "idle": rest}, seat
    if person.get("with") == "cane":
        led = {
            k: hands(motion.with_cane(skeleton, out[k]["clip"], out[k]["pelvis"], k == "walk"))
            for k in ("walk", "idle")
        }
        led["walk"]["stride"] = out["walk"]["stride"]
        return {**{k: out[k] for k in ("sit", "wave")}, **led}, seat
    out["ride"] = hands(motion.pedalling(skeleton, saddle, 0.8 if "Child" in person["name"] else 1))
    if "Child" not in person["name"]:
        out["hold"] = hands(motion.holding(skeleton, out["idle"]["clip"], out["idle"]["pelvis"]))
    return out, seat


def prepare(index):
    person = dict(CAST[index])
    folder, name = person["name"].split("/")
    avatar = rocketbox.avatar(folder, name)
    gender = "f" if "Female" in name else "m"
    weights = merged(avatar)
    skeleton = motion.Skeleton(avatar)
    person["joints"] = skeleton.joints
    points = relaxed(avatar, gender)
    colour, mask = tile(person, {**avatar, "points": points}, weights)
    meshes = solid(person, index, avatar, weights, points)
    clips, seat = takes(person, avatar, skeleton, weights, points, gender)
    tall = float(points[:, 1].max())
    print(name, [len(m["triangles"]) for m in meshes], f"{tall:.2f} m", *clips, flush=True)
    return {
        "about": {
            "kind": ("girl" if gender == "f" else "boy") if "Child" in name else "woman" if gender == "f" else "man",
            "old": person.get("old", False),
            "with": person.get("with"),
            "cover": person.get("cover", False),
            "hair": person.get("hair", ()),
            "tall": round(tall, 3),
            "seat": round(seat, 3),
            "skin": person["skin"],
        },
        "colour": colour,
        "mask": mask,
        "meshes": meshes,
        "skeleton": skeleton,
        "clips": clips,
        "gender": gender,
    }


class Pack:
    """Arrays laid end to end, each found by its byte offset and length."""

    def __init__(self):
        self.parts, self.size, self.seen = [], 0, {}

    def put(self, array):
        data = np.ascontiguousarray(array).tobytes()
        if data in self.seen:
            return self.seen[data]
        at = [self.size, array.size]
        self.parts.append(data + bytes(-len(data) % 4))
        self.size += len(self.parts[-1])
        self.seen[data] = at
        return at


def whole(values, unit_):
    return np.clip(np.round(np.asarray(values) * unit_), -32767, 32767).astype(np.int16)


def write(people):
    pack_ = Pack()
    low = np.min([m["points"].min(0) for p in people for m in p["meshes"]], 0) - 0.01
    size = np.max([m["points"].max(0) for p in people for m in p["meshes"]], 0) + 0.01 - low
    head = {"bones": ALL, "parent": PARENT, "low": low.tolist(), "size": size.tolist(), "dye": dress.DYE, "people": []}
    for person in people:
        about = person["about"]
        about["levels"] = []
        for mesh in person["meshes"]:
            vertices, index = pack(mesh, low, size)
            about["levels"].append({"vertices": pack_.put(vertices), "index": pack_.put(index)})
        about["joints"] = pack_.put(person["skeleton"].joints.astype(np.float32))
        about["rest"] = pack_.put(person["skeleton"].rest.astype(np.float32))
        about["clips"] = {}
        for name, take in person["clips"].items():
            clip = take["clip"]
            about["clips"][name] = {
                "rows": len(clip.turns),
                "fps": clip.fps,
                "stride": round(take["stride"], 4),
                "turns": pack_.put(whole(clip.turns, 32767)),
                "pelvis": pack_.put(whole(take["pelvis"], 8192)),
            }
            if clip.extra is not None:
                flat = clip.extra * ([4096] * 4 + [8192] * 3)
                about["clips"][name]["extra"] = pack_.put(np.round(flat).astype(np.int16))
        head["people"].append(about)
    text = json.dumps(head, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    (OUT / "people.bin").write_bytes(struct.pack("<I", len(text)) + text + b"".join(pack_.parts))


def write_picture(people, key, name, quality, smaller=1):
    sheet = np.zeros((HIGH, WIDE, 3))
    for k, person in enumerate(people):
        x, y = (k % COLUMNS) * TILE, (k // COLUMNS) * (TILE + TILE // 2)
        sheet[y : y + TILE + TILE // 2, x : x + TILE] = person[key]
    image = Image.fromarray((np.clip(sheet, 0, 1) * 255 + 0.5).astype(np.uint8))
    image.reduce(smaller).save(OUT / name, quality=quality, method=6)


if __name__ == "__main__":
    for clips in LOOPS.values():
        for at in clips.values():
            rocketbox.clip(at[0], len(at) == 1)
    sys.path[:] = [p for p in sys.path if "/bpy/" not in p]
    with ProcessPoolExecutor(8, mp_context=get_context("spawn")) as pool:
        cast = list(pool.map(prepare, range(len(CAST))))
    OUT.mkdir(exist_ok=True)
    write_picture(cast, "colour", "people.webp", 82)
    write_picture(cast, "mask", "people-mask.webp", 70, 2)
    write(cast)
