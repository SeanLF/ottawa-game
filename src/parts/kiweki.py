"""Kiweki Point for kiweki.mjs: its paths from the map laid on the ground of the page, the line and heights of the Pidaban footbridge, and the ground under every work of art there.

usage: python kiweki.py <osm.json> <grow> <kiweki.json>
osm.json: the answer of the Overpass API for 45.4275,-75.7060,45.4330,-75.6950 (OpenStreetMap contributors, ODbL, 25 December 2026), out geom.
"""

import base64
import json
import pathlib
import sys

import numpy as np
import shapely

sys.path.insert(0, sys.argv[2])
from land import local

GROW = pathlib.Path(sys.argv[2])
CELL, STEP = 128, 2
LIFT = 0.06
made = {(f"{e['type'][0]}{e['id']}"): e for e in json.load(open(sys.argv[1]))["elements"]}


def line(own):
    e = made[own]
    return np.array(local([[p["lon"], p["lat"]] for p in e.get("geometry") or [e]]))


BLOCKS = {}


def block(i, j):
    if (i, j) not in BLOCKS:
        d = json.loads((GROW / f"cache/t35_{i}_{j}.json").read_text())
        BLOCKS[i, j] = np.frombuffer(base64.b64decode(d["ground"]), "<f4").reshape(d["n"], d["n"])
    return BLOCKS[i, j]


def ground(x, y):
    """The ground as the page draws it, the higher one of the two ways to cut a square into triangles."""
    i, j = int(np.floor(x / CELL)), int(np.floor(y / CELL))
    g = block(i, j)
    u, v = (x - i * CELL) / STEP, (y - j * CELL) / STEP
    a, b = min(int(u), 63), min(int(v), 63)
    p, q = u - a, v - b
    o, r, t, s = (float(g[b, a]), float(g[b, a + 1]), float(g[b + 1, a]), float(g[b + 1, a + 1]))
    one = o + (r - o) * p + (s - r) * q if p > q else o + (s - t) * p + (t - o) * q
    two = o + (r - o) * p + (t - o) * q if p + q < 1 else s + (t - s) * (1 - p) + (r - s) * (1 - q)
    return max(one, two)


CENTRE, RIM = np.array([-375.9, 993.3]), 17.2
WAYS = {
    "w46137206": 4,
    "w1266650212": 2.5,
    "w1266650213": 4,
    "w1272556113": 2.4,
    "w1272556115": 2.4,
    "w1272556116": 2.4,
    "w1272556117": 2.4,
    "w1283497122": 4,
    "w680383859": 4,
    "w1582197666": 2.5,
    "w1283497123": 2,
    "w1283497124": 2,
    "w1283497126": 2,
    "w1283497125": 2,
    "w1283497129": 2,
    "w1283497127": 2,
    "w1283497128": 2,
}
strips = [shapely.LineString(line(k)).buffer(w / 2, quad_segs=3, cap_style="round") for k, w in WAYS.items()]


def court(loop, path):
    """The paving between a loop and the path it leaves."""
    return shapely.make_valid(
        shapely.Polygon(shapely.LineString(line(loop)).buffer(0.1).exterior).union(
            shapely.convex_hull(shapely.LineString(line(loop)))
        )
    )


plazas = [court("w1582197666", ""), court("w1272556113", "")]
bridge = line("w1266650211")
disc = shapely.Point(CENTRE).buffer(RIM - 0.3, quad_segs=24)
low = shapely.LineString(line("w46137206")).buffer(2, quad_segs=3)
hall = shapely.Point(CENTRE).buffer(13.6, quad_segs=24)
floor = shapely.unary_union([*strips, *plazas])
entry = shapely.LineString(np.vstack([CENTRE, line("w1283497130")[[-1]]])).buffer(1.4, cap_style="flat")
floor = shapely.unary_union(
    [floor.difference(disc.difference(low)), low.difference(hall), entry.difference(disc)]
).simplify(0.04)
floor = max(shapely.get_parts(floor), key=lambda p: p.area)
at, index, seen = [], [], {}


def corner(x, y):
    key = (round(x, 2), round(y, 2))
    if key not in seen:
        seen[key] = len(at)
        at.append([key[0], key[1], round(ground(*key) + LIFT, 3)])
    return seen[key]


x1, y1, x2, y2 = floor.bounds
for a in range(int(x1 // STEP), int(x2 // STEP) + 1):
    for b in range(int(y1 // STEP), int(y2 // STEP) + 1):
        for part in shapely.get_parts(
            shapely.box(a * STEP, b * STEP, (a + 1) * STEP, (b + 1) * STEP).intersection(floor)
        ):
            if part.geom_type != "Polygon" or part.area < 1e-3:
                continue
            for t in shapely.get_parts(shapely.constrained_delaunay_triangles(part)):
                k = [corner(*p) for p in list(shapely.geometry.polygon.orient(t, 1.0).exterior.coords)[:3]]
                if len(set(k)) == 3:
                    index += k
rings = [[[round(x, 2), round(y, 2)] for x, y in r.coords] for r in (floor.exterior, *floor.interiors)]
X0, Y0 = np.floor(x1 / STEP) * STEP - STEP, np.floor(y1 / STEP) * STEP - STEP
n, m = int((x2 - X0) // STEP) + 3, int((y2 - Y0) // STEP) + 3
near = floor.buffer(3)
z = [
    [
        round(ground(X0 + a * STEP, Y0 + b * STEP) + LIFT, 2)
        if near.contains(shapely.Point(X0 + a * STEP, Y0 + b * STEP))
        else 0
        for a in range(n)
    ]
    for b in range(m)
]


def along(p, step):
    l = shapely.LineString(p)
    k = max(1, round(l.length / step))
    return [[round(v, 2) for v in l.interpolate(l.length * t / k).coords[0]] for t in range(k + 1)]


def laid(p, step=1.0):
    return [[*q, round(ground(*q), 2)] for q in along(p, step)]


span = along(bridge, 2.0)
foot = [round(ground(*q), 2) for q in span]
WORKS = {
    "moose": "n14397871324",
    "bear": "n14397871325",
    "thunderbird": "n14397871326",
    "jay": "n14397871327",
    "otter": "n14397871328",
    "walleye": "n14397871329",
    "beaver": "n14397871330",
    "champlain": "n249182226",
    "innini": "n5008656809",
    "line": "n4177235735",
    "nest": "n4177235736",
    "planet": "n4177235737",
    "reclaim": "n4177235739",
    "majestic": "n2698253713",
}
BEASTS = ("moose", "bear", "thunderbird", "jay", "otter", "walleye", "beaver")
walk = shapely.LineString(line("w46137206"))


def beside(p):
    return [round(v, 2) for v in walk.interpolate(walk.project(shapely.Point(p))).coords[0]]


out = {
    "floor": {
        "at": [v for p in at for v in p],
        "index": index,
        "rings": rings,
        "grid": {"x": float(X0) - 0.5, "y": float(Y0) - 0.5, "n": n, "z": [v for r in z for v in r]},
    },
    "bridge": {"line": span, "foot": foot},
    "steps": laid(
        np.vstack(
            [
                line(k)
                for k in (
                    "w1283497128",
                    "w1283497127",
                    "w1283497129",
                    "w1283497125",
                    "w1283497126",
                    "w1283497124",
                    "w1283497123",
                )
            ]
        ),
        0.5,
    ),
    "south": laid(line("w1582197665")),
    "north": laid(
        [
            [-337.9, 1028.0],
            [-342.5, 1021.6],
            [-344.3, 1020.4],
            [-346.2, 1020.1],
            [-348.0, 1020.2],
            [-355.3, 1022.0],
            [-359.6, 1020.4],
            [-361.0, 1019.0],
            [-363.3, 1012.4],
            [-364.3, 1010.2],
            [-366.4, 1008.9],
            [-369.2, 1008.6],
            [-373.2, 1009.0],
        ]
    ),
    "back": laid(shapely.LineString(line("w1582197666")).parallel_offset(1.75, "left", join_style="round").coords),
    "under": [
        round(ground(*(CENTRE + np.array([np.cos(t), np.sin(t)]) * 13.9)), 2) for t in np.arange(72) * np.pi / 36
    ],
    "rim": [round(ground(*(CENTRE + np.array([np.cos(t), np.sin(t)]) * RIM)), 2) for t in np.arange(72) * np.pi / 36],
    "top": round(
        max(
            ground(*(CENTRE + np.array([np.cos(t), np.sin(t)]) * r))
            for t in np.arange(72) * np.pi / 36
            for r in (3, 6, 9, 11, 13, 15, 17)
        ),
        2,
    ),
    "works": {
        k: [
            *(round(float(v), 2) for v in line(w)[0]),
            round(ground(*line(w)[0]), 2),
            *(beside(line(w)[0]) if k in BEASTS else ()),
        ]
        for k, w in WORKS.items()
    },
}
pathlib.Path(sys.argv[3]).write_text(json.dumps(out, separators=(",", ":")) + "\n")
print(
    "floor",
    round(floor.area),
    "m2",
    len(index) // 3,
    "triangles",
    sum(map(len, rings)),
    "corners, grid",
    n,
    m,
    "top",
    out["top"],
)
print("bridge", list(zip([p[1] for p in span], foot))[::4])
print("under", out["under"][::4])
print("rim", out["rim"][::4])
print("works", out["works"])
print("back", out["back"][:3], out["back"][-1])
