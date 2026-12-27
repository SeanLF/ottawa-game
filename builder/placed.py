import json
import math
import pathlib
import sys

sys.dont_write_bytecode = True
from land import KX, KZ, LAT, LON, MX, MY, to

GAME = pathlib.Path("/Users/sean/Developer/ottawa-workshop/source/build/unreal/places")
BEND = -0.00868


def spot(x, z):
    e, n = to.transform(LON + x / KX, LAT - z / KZ)
    return round(float(e - MX), 2), round(float(n - MY), 2)


def rows(kind):
    for f in sorted((GAME / kind).glob("*.json")):
        for r in json.loads(f.read_text()):
            if isinstance(r, dict) and "mesh" in r:
                x, y = spot(r["at"][0], r["at"][2])
                s = r.get("scale", 1)
                s = [round(v, 3) for v in s] if isinstance(s, list) else s
                yield (
                    r["mesh"],
                    x,
                    y,
                    round(math.remainder(-math.radians(r.get("yaw", 0)) + BEND - math.pi / 2, 2 * math.pi), 3),
                    s[0] if isinstance(s, list) and len(set(s)) == 1 else s,
                )


SAME = {
    "flame_hill": ("flame", "both"),
    "monument_1812_stones": ("war_1812", "both"),
    "fence_hill_pier": ("hill_pier", "both"),
    "fence_hill_bare_pier": ("hill_pier_bare", "both"),
    "fence_hill_lamp_pier": ("hill_pier_lamp", "both"),
    "gate_hill_lamp_pier": ("hill_gate_lamp", "both"),
    "gate_hill_great_pier": ("hill_gate_great", "both"),
    "fence_hill_wall_a": ("hill_wall_a", "both"),
    "fence_hill_wall_b": ("hill_wall_b", "both"),
    "fence_hill_wall_c": ("hill_wall_c", "both"),
    "fence_hill_wall_new": ("hill_wall_new", "both"),
    "fence_hill_wall_short": ("hill_wall_short", "both"),
    "fence_hill_unit": ("hill_iron", "today"),
    "gate_hill_bay": ("hill_gate_bay", "today"),
    "gate_hill_twisted": ("hill_gate_twisted", "today"),
    "gate_hill_straight": ("hill_gate_straight", "today"),
    "bollard_hill": ("bollard_granite", "today"),
    "bollard_hill_black": ("bollard_steel", "today"),
}
out = []
count = {}


def add(model, x, y, turn, size, world):
    count[model] = count.get(model, 0) + 1
    out.append(
        {"id": f"{model}-{count[model]}", "model": model, "x": x, "y": y, "turn": turn, "size": size, "world": world}
    )


for mesh, x, y, turn, size in rows("hill"):
    if mesh not in SAME:
        continue
    model, world = SAME[mesh]
    add(model, x, y, turn, size, world)
    if mesh.startswith("fence_hill_wall_"):
        add("hill_rail_short" if mesh.endswith("short") else "hill_rail", x, y, turn, size, "today")
    if mesh.startswith("fence_hill_wall_") and mesh != "fence_hill_wall_short":
        add("hill_green", x, y, turn, size, "solarpunk")
import base64
import re
from functools import cache

import numpy as np

HERE = pathlib.Path(__file__).parent
newest = {}
for f in (HERE / "cache").glob("t[0-9]*_*_*.json"):
    v, i, j = map(int, re.fullmatch(r"t(\d+)_(-?\d+)_(-?\d+)", f.stem).groups())
    if newest.get((i, j), (0,))[0] < v:
        newest[i, j] = (v, f)


@cache
def tile(i, j):
    if (i, j) not in newest:
        return None
    d = json.loads(newest[i, j][1].read_text())
    nums = lambda k, n: np.frombuffer(base64.b64decode(d.get(k) or ""), "f4").reshape(-1, n)
    bits = np.unpackbits(np.frombuffer(base64.b64decode(d["solid"]), "u1"))[:16384].reshape(128, 128)
    return (
        bits,
        nums("trees", 6)[:, :2],
        nums("things", 7)[:, :2],
        nums("paths", 10)[:, :5],
        nums("ground", 1).reshape(d["n"], d["n"]),
    )


def around(x, y, k):
    return [
        np.concatenate(
            [t[k] for a in (-1, 0, 1) for b in (-1, 0, 1) if (t := tile(int(x // 128) + a, int(y // 128) + b))]
            or [np.zeros((0, 5 if k == 3 else 2))]
        )
    ][0]


def solid(x, y):
    t = tile(int(x // 128), int(y // 128))
    return True if t is None else bool(t[0][int(y % 128), int(x % 128)])


def slope(x, y):
    t = tile(int(x // 128), int(y // 128))
    a, b = min(62, int(x % 128 / 2)), min(62, int(y % 128 / 2))
    g = t[4][b : b + 3, a : a + 3]
    return float(g.max() - g.min())


near = {}


def free(x, y, r, apart, model):
    if (
        solid(x, y)
        or any(solid(x + math.cos(a) * r, y + math.sin(a) * r) for a in np.arange(0, 6.28, 0.6))
        or slope(x, y) > 0.9
    ):
        return False
    for k, room in ((1, 0.7), (2, 0.8)):
        p = around(x, y, k)
        if len(p) and np.hypot(p[:, 0] - x, p[:, 1] - y).min() < r + room:
            return False
    w = around(x, y, 3)
    if len(w):
        a, b = w[:, :2], w[:, 2:4]
        d = b - a
        t = np.clip(((np.array([x, y]) - a) * d).sum(1) / np.maximum((d**2).sum(1), 1e-6), 0, 1)
        q = a + d * t[:, None]
        if (np.hypot(q[:, 0] - x, q[:, 1] - y) - w[:, 4] / 2).min() < r * 0.6 + 0.3:
            return False
    return all(
        math.hypot(x - a, y - b) > (apart if m == model else r + s + 0.4)
        for a, b, s, m in near.get((int(x // 32), int(y // 32)), [])
    )


def keep(model, x, y, r):
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            near.setdefault((int(x // 32) + a, int(y // 32) + b), []).append((x, y, r, model))


MARKET = (344, 774)
told = {}
bays = [
    r
    for r in rows("things")
    if r[0] in ("bay_frame", "bay_frame_wall") and math.hypot(r[1] - MARKET[0], r[2] - MARKET[1]) < 150
]
for k, (_, x, y, turn, size) in enumerate(bays):
    add(("bay_flowers", "bay_orchard", "bay_corn")[k % 3], x, y, turn, size, "today")
for k, (_, x, y, turn, size) in enumerate(bays[::2]):
    if solid(x, y):
        continue
    add(("stall_flowers", "stall_orchard", "stall_bakery", "stall_corn")[k % 4], x, y, turn, size, "solarpunk")
    keep("stall", x, y, 2)
SOFT = {
    "stage_boards": ("stage", 2.4, 60),
    "honour_flowers": ("honour_flowers", 1, 20),
    "honour_vegetables": ("honour_vegetables", 1, 20),
    "fountain": ("drinking_fountain", 0.6, 40),
    "canoe_rack": ("canoes", 2.4, 12),
    "hand_cart": ("hand_cart", 1, 26),
    "parasol": ("table_parasol", 1.9, 9),
    "bike_cargo": ("cargo_bike", 1, 18),
    "bed_green": ("planter_green", 0.8, 5),
    "bed_plum": ("planter_plum", 0.8, 5),
    "bed_lime": ("planter_plum", 0.8, 5),
    "sunflowers_tall": ("sunflowers", 0.4, 1.5),
    "table_muskoka": ("table_parasol", 1.9, 9),
    "firewood_0": ("firewood", 1, 14),
    "bench_rib": ("bench_rib", 1.1, 14),
    "bed_box_01": ("planter_low", 0.9, 8),
    "bed_box_03": ("planter_low", 0.9, 8),
    "sitting_stone_0": ("sitting_stone", 0.8, 3),
    "sitting_stone_1": ("sitting_stone", 0.8, 3),
    "mums_aster": ("asters", 0.4, 1.6),
}
wide = [r for r in rows("things") if r[0] in SOFT and -900 < r[1] < 1000 and -700 < r[2] < 1100]
for mesh in SOFT:
    model, r, apart = SOFT[mesh]
    for m, x, y, turn, size in wide:
        told.setdefault(model, [0, 0])
        if m != mesh:
            continue
        told[model][1] += 1
        if free(x, y, r, apart, model):
            add(model, x, y, turn, 1.0, "solarpunk")
            keep(model, x, y, r)
            told[model][0] += 1
print("kept", told)
f = pathlib.Path(sys.argv[1])
old = [r for r in json.loads(f.read_text())] if f.exists() else []
new = out + [r for r in old if r["model"] not in count]
f.write_text("[\n" + ",\n".join("  " + json.dumps(r, separators=(", ", ": ")) for r in new) + "\n]\n")
print(count)
