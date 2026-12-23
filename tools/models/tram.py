"""The tram: three kinds of section, a door leaf and a bellows, to site/models/tram.glb; places in vehicles.json."""

import json
from pathlib import Path

import numpy as np
from solid import (
    FLOOR,
    GLASS,
    GLOSS,
    HEAD,
    LAMP,
    METAL,
    PAINT,
    PLAIN,
    RUBBER,
    SCREEN,
    STRAP,
    WINDOW,
    WOOD,
    Sheet,
    Solid,
    glb,
    inward,
    mesh,
    strip,
    unit,
)

OUT = Path(__file__).resolve().parents[2] / "site/models"
SKIN = np.array(
    [
        *[(0.16, 1.15), (0.35, 1.2), (0.65, 1.2), (0.95, 1.2), (2.35, 1.14)],
        *[(2.6, 1.07), (2.75, 0.96), (2.87, 0.77), (2.95, 0.48), (3, 0)],
    ]
)
LINING = np.array(
    [(0.35, 1.13), (0.65, 1.13), (0.95, 1.13), (2.35, 1.07), (2.5, 0.92), (2.56, 0.7), (2.56, 0.35), (2.56, 0)]
)
GROUND, SILL, TOP = 0.35, 0.95, 2.35
JOINT = 0.2
STEP = 0.2
SEAT = 0.45
RAIL = (0.52, 2.38)
STRAP_LOW = 2.13
REACH = np.array([-0.2, 0.14])
PORTAL = (0.78, 2.26)
SHEER = {"low": SILL, "rise": 0.16, "from": 1.0, "over": 2.7}
CREAM, IVORY, OAK, TEAK = "#ece2cd", "#f6f0e2", "#b98a55", "#a87443"
STEEL, IRON, GREEN, YELLOW, LEATHER = "#c9c7c0", "#33363a", "#1f4a3d", "#e6a62a", "#6f4526"
BOW = 1.75
NOSE = np.array(
    [
        *[(0.16, 1.72), (0.35, 1.84), (0.6, 1.93), (0.95, 1.95), (1.12, 1.92), (1.5, 1.8), (1.92, 1.61)],
        *[(2.35, 1.33), (2.6, 1.08), (2.75, 0.88), (2.87, 0.62), (2.95, 0.32), (3.0, 0.0)],
    ]
)
SECTIONS = {
    "cab": {
        "ends": (-3.7, BOW),
        "doors": [(-0.25, 1.05)],
        "windows": [(-3.36, -1.96), (-1.86, -0.44), (1.25, 1.68)],
        "bogie": -1.9,
        "rows": [(-3.08, 0), (-1.78, 1), (-1.08, 0)],
        "podium": (-3.46, -0.6),
        "poles": [(0.62, -0.42), (-0.62, -0.42), (0.62, 1.12), (-0.62, 1.12), (0.21, -1.44), (-0.63, -2.42)],
        "straps": (-3.2, -0.6),
    },
    "mid": {
        "ends": (-2.8, 2.8),
        "doors": [(-0.65, 0.65)],
        "windows": [(-2.5, -0.8), (0.8, 2.5)],
        "bogie": None,
        "rows": [(-2.12, 0), (-1.3, 0)],
        "podium": None,
        "poles": [(0.62, -0.82), (-0.62, -0.82), (0.62, 0.82), (-0.62, 0.82), (0, 0), (0, 2.3)],
        "straps": (-2.4, 2.4),
    },
    "bogie": {
        "ends": (-3.0, 3.0),
        "doors": [],
        "windows": [(-2.7, -0.95), (-0.85, 0.85), (0.95, 2.7)],
        "bogie": 0.0,
        "rows": [(-2.5, 0), (-1.25, 1), (-0.62, 0), (0.62, 1), (1.25, 0), (2.5, 1)],
        "podium": (-2.8, 2.8),
        "poles": [(0.21, -1.88), (-0.63, -0.94), (0.21, 0.0), (-0.63, 0.94), (0.21, 1.88)],
        "straps": (-2.6, 2.6),
    },
}
PAIRS = [0.875, 0.425, -0.86]


def shell(middle):
    return lambda c: (c - middle) * [1, 1, 0] if len(middle) == 3 and middle[2] is None else c - middle


def outward(c):
    return (c - [0, 1.5, 0]) * [1, 1, 0]


def inwards(c):
    return -outward(c)


def cuts(ends, spans, most=0.62):
    marks = sorted({*ends, *[z for span in spans for z in span if ends[0] < z < ends[1]]})
    out = [marks[0]]
    for a, b in zip(marks, marks[1:], strict=False):
        n = max(1, int(np.ceil((b - a) / most)))
        out += [a + (b - a) * k / n for k in range(1, n + 1)]
    return np.array(out)


def half(profile, z, side):
    y, x = profile[:, 0], profile[:, 1]
    return np.stack(np.broadcast_arrays(side * x[:, None], y[:, None], z[None]), 2).astype(float)


def spans(z, ranges):
    return [(int(np.abs(z - a).argmin()), int(np.abs(z - b).argmin())) for a, b in ranges]


def shelled(faces):
    return faces.mean(1)


def add(solid, faces, kind, colour, away):
    faces = np.asarray(faces).reshape(-1, 3, 3)
    normal = np.cross(faces[:, 1] - faces[:, 0], faces[:, 2] - faces[:, 0])
    faces = faces[np.linalg.norm(normal, axis=1) > 1e-9]
    out = away(faces.mean(1)) if callable(away) else np.broadcast_to(np.asarray(away, float), (len(faces), 3))
    normal = np.cross(faces[:, 1] - faces[:, 0], faces[:, 2] - faces[:, 0])
    wrong = (normal * out).sum(1) < 0
    faces = faces.copy()
    faces[wrong] = faces[wrong][:, ::-1]
    solid.add(faces, kind, colour)


def opening(solid, glass, outer, inner, a, b, side, frame=RUBBER):
    """Gasket, reveal and pane of one window that is cut in both sheets."""
    normal = np.array([side, 0.03, 0])
    edge, lip, back = outer.outline(a), None, inner.outline(b)
    lip = inward(edge, 0.024, 0.008, normal)
    middle = edge.mean(0)
    add(solid, strip(edge, lip), frame, "#17191b", normal)
    add(solid, strip(lip, back), PLAIN, "#4a4a47", lambda c: (middle - c) * [0, 1, 1])
    pane = outer.pane(a) - normal * 0.022
    add(glass, pane, GLASS, "#dfeee9", normal)


def seat(solid, x, y, z, back, handle):
    """Oak slats on a green steel frame; faces +z unless `back`."""
    s = Solid()
    pan = [(0.205, 0.443, 0.16), (0.105, 0.436, 0.02), (0.005, 0.432, -0.02), (-0.095, 0.44, -0.12)]
    rest = [
        (-0.193, 0.52, 1.28),
        (-0.215, 0.62, 1.36),
        (-0.236, 0.72, 1.36),
        (-0.257, 0.82, 1.36),
        (-0.283, 0.92, 1.22),
    ]
    for dz, dy, tilt in pan:
        s.box((0.42, 0.018, 0.09), (0, dy, dz), WOOD, OAK, 0.005, tilt)
    for dz, dy, tilt in rest:
        s.box((0.42, 0.016, 0.088), (0, dy, dz), WOOD, OAK, 0.005, tilt)
    for sx in (-0.17, 0.17):
        path = [(sx, 0.422, 0.23), (sx, 0.412, 0), (sx, 0.428, -0.14), (sx, 0.5, -0.215), (sx, 0.94, -0.305)]
        s.tube(path, 0.012, PLAIN, GREEN, 6)
    s.tube([(0, 0.41, -0.02), (0, 0.02, -0.02)], 0.024, PLAIN, GREEN, 8, caps=False)
    s.lathe([(0.075, 0.0), (0.07, 0.018), (0.024, 0.03)], (0, 0, -0.02), (0, 1, 0), PLAIN, GREEN, 10)
    if handle:
        hx = 0.215 * handle
        path = [
            (hx, 0.66, -0.245),
            (hx * 1.12, 0.8, -0.262),
            (hx * 1.12, 0.96, -0.3),
            (hx * 0.8, 1.0, -0.31),
            (0, 1.0, -0.31),
        ]
        s.tube([*path, (-hx, 0.95, -0.305)], 0.013, METAL, YELLOW, 6)
    solid.join(s, np.pi if back else 0.0, (x, y, z))


def pole(solid, x, z, low=GROUND, high=2.56):
    solid.tube([(x, low, z), (x, high, z)], 0.0175, METAL, YELLOW, 10, caps=False)
    for y, up in ((low, 1), (high, -1)):
        solid.lathe([(0.045, 0), (0.042, 0.012), (0.0175, 0.02)], (x, y, z), (0, up, 0), METAL, STEEL, 12)


def strap(solid, x, z):
    solid.tube([(x - 0.022, RAIL[1], z), (x + 0.022, RAIL[1], z)], 0.024, STRAP, LEATHER, 8)
    solid.box((0.03, RAIL[1] - STRAP_LOW - 0.07, 0.008), (x, (RAIL[1] + STRAP_LOW + 0.07) / 2, z), STRAP, LEATHER)
    a = np.arange(14) * 2 * np.pi / 14
    ring = np.stack([np.full(14, x), STRAP_LOW + 0.02 + np.cos(a) * 0.055, z + np.sin(a) * 0.055], 1)
    solid.tube(ring, 0.009, STRAP, IVORY, 6, closed=True)


def screen(solid, x, z, normal=1):
    """The low panel beside a door."""
    reach = np.sign(x) * np.array([1.1, 0.62])
    solid.box((0.46, 0.6, 0.02), (reach.mean(), 0.82, z), WOOD, OAK, 0.006)
    solid.tube([(reach[0], 1.16, z), (reach[1], 1.16, z), (reach[1], 0.36, z)], 0.014, METAL, STEEL, 8)


def bogie(solid, z):
    solid.box((1.9, 0.12, 2.35), (0, 0.25, z), RUBBER, "#1d1f21", 0.03)
    for dz in (-0.86, 0.86):
        for sx in (-1, 1):
            at = (sx * 1.0, 0.26, z + dz)
            profile = [(0.0, 0.05), (0.08, 0.05), (0.1, 0.03), (0.2, 0.02), (0.23, 0.05), (0.26, 0.05), (0.26, -0.06)]
            solid.lathe(profile, at, (sx, 0, 0), METAL, "#4a4d50", 24)
        solid.box((2.12, 0.06, 0.2), (0, 0.27, z + dz), RUBBER, "#26282a", 0.02)


def lining(solid, faces, cells, extra=0.0):
    for row, (kind, colour) in enumerate([(WOOD, OAK), (WOOD, OAK), (PLAIN, CREAM), *[(PLAIN, IVORY)] * 4]):
        mine = faces[cells[:, 0] == row]
        if len(mine):
            add(solid, mine, kind, colour, inwards)


def portal(low=GROUND):
    wide, high, r = *PORTAL, 0.2
    a = np.linspace(0, np.pi / 2, 6)
    right = [(wide - r + r * np.cos(t), high - r + r * np.sin(t)) for t in a]
    left = [(-x, y) for x, y in right[::-1]]
    return np.array([(wide, low), *right, *left, (-wide, low)])


def polar(ring, turns):
    """Where rays from the middle of the floor meet an outline round it."""
    way = np.stack([np.cos(turns), np.sin(turns)], 1)
    a, b = ring[:-1] - [0, GROUND], ring[1:] - [0, GROUND]
    cross = lambda u, v: u[..., 0] * v[..., 1] - u[..., 1] * v[..., 0]  # noqa: E731
    out = []
    for d in way:
        t = np.clip(-cross(d, a) / np.where(np.abs(cross(d, b - a)) < 1e-9, 1e-9, cross(d, b - a)), 0, 1)
        at = a + (b - a) * t[:, None]
        off = np.abs(cross(d, at)) + (at @ d < 0) * 9
        out.append(at[off.argmin()])
    return np.array(out) + [0, GROUND]


def ends(solid, z, way):
    """The wall round the passage to the next section; `way` points out of the section."""
    door = portal()
    skin = np.concatenate([SKIN[:, ::-1], (SKIN[:-1, ::-1] * [-1, 1])[::-1]])
    flat = lambda ring, at: np.column_stack([ring[:, 0], ring[:, 1], np.full(len(ring), at)])  # noqa: E731
    solid.fill(flat(skin, z), [flat(door + [0, 1e-4], z)], RUBBER, "#24262a", (0, 0, way))
    room = np.concatenate([LINING[:, ::-1], (LINING[:-1, ::-1] * [-1, 1])[::-1]])
    turn = lambda ring: np.arctan2(ring[:, 1] - GROUND, ring[:, 0])  # noqa: E731
    turns = np.unique(np.concatenate([turn(room), turn(door), np.linspace(0, np.pi, 25)]).round(4))
    share = np.array([0, 0.3, 0.7, 1])[:, None, None]
    wall = polar(door, turns) * (1 - share) + polar(room, turns) * share
    points = np.dstack([wall, np.full(wall.shape[:2], z - way * 0.05)])
    add(solid, Sheet(points).solid()[0], PLAIN, CREAM, (0, 0, -way))
    a, b = flat(door, z), flat(door, z - way * 0.05)
    add(solid, strip(a, b, closed=False), METAL, STEEL, lambda c: [0, 1.4, 0] - c * [1, 1, 0])


def nose_points(inset=0.0, rows=NOSE, turns=None):
    turns = (
        np.radians([-90, -80, -70, -57, -44, -32, -20, -10, 0, 10, 20, 32, 44, 57, 70, 80, 90])
        if turns is None
        else turns
    )
    wide = np.interp(rows[:, 0], SKIN[:, 0], SKIN[:, 1]) - inset
    long = rows[:, 1] - inset
    s, c = np.sin(turns), np.clip(np.cos(turns), 0, 1)
    x = np.maximum(wide, 0)[:, None] * (np.sign(s) * np.abs(s) ** 0.8)[None]
    z = BOW + np.maximum(long, 0)[:, None] * (c**0.8)[None]
    return np.stack([x, np.broadcast_to(rows[:, :1], x.shape), z], 2)


def sheer(z):
    along = np.clip((z - SHEER["from"]) / SHEER["over"], 0, 1)
    return SHEER["low"] + SHEER["rise"] * along * along


def nose(solid, glass):
    outer = Sheet(nose_points())
    hole = outer.cut((4, 8), (2, 14), 0.17, 6)
    faces, cells = outer.solid()
    dark = ((cells[:, 1] < 2) | (cells[:, 1] >= 14)) & (cells[:, 0] >= 3) & (cells[:, 0] < 7)
    corner = (cells[:, 0] >= 4) & (cells[:, 0] < 8) & (cells[:, 1] >= 2) & (cells[:, 1] < 14)
    middle = np.array([0, 1.4, BOW - 0.6])
    away = lambda c: c - middle  # noqa: E731
    low = (cells[:, 0] == 0) & (cells[:, 1] >= 2) & (cells[:, 1] < 14)
    add(solid, faces[low], RUBBER, "#2b2d30", away)
    add(solid, faces[(dark | corner) & ~low], GLOSS, "#0d0f11", away)
    add(solid, faces[~(dark | corner) & ~low], PAINT, "#ffffff", away)
    rows = NOSE[1:10]
    inner = Sheet(nose_points(0.07, rows))
    back = inner.cut((3, 7), (2, 14), 0.13, 6)
    add(solid, inner.solid()[0], PLAIN, "#55574f", lambda c: middle - c)
    edge, rim = outer.outline(hole), inner.outline(back)
    centre = edge.mean(0)
    normal = unit(edge - middle)
    lip = inward(edge, 0.03, 0, None) - normal * 0.008
    add(solid, strip(edge, lip), RUBBER, "#121416", away)
    add(solid, strip(lip, rim), PLAIN, "#2a2b2c", lambda c: centre - [0, 0, 0.5] - c)
    pane = outer.pane(hole)
    add(glass, pane - unit(pane - middle) * 0.02, GLASS, "#d6e6e4", away)
    for side in (-1, 1):
        t = np.radians(40) * side
        near = nose_points(0, np.array([[0.66, 1.934], [0.72, 1.938]]), np.array([t - 0.04, t, t + 0.04]))
        out = unit(np.cross(near[0, 2] - near[0, 0], near[1, 1] - near[0, 1]))
        out = out * np.sign(out[2])
        at = near[:, 1].mean(0) + out * 0.03
        solid.lathe([(0.158, -0.11), (0.142, 0.012), (0.128, 0.02), (0.112, 0.006)], at, out, GLOSS, "#0d0f11", 32)
        solid.lathe([(0.112, 0.006), (0.098, 0.014), (0.084, 0.006)], at, out, HEAD, "#fff1d8", 32)
        solid.lathe([(0.084, 0.006), (0.05, 0.002)], at, out, METAL, "#6b6d6e", 32)
        solid.lathe([(0.05, 0.002), (0.03, 0.012), (0.0, 0.016)], at, out, HEAD, "#ffffff", 24)
    turns = np.radians(np.linspace(-62, 62, 41))
    tall = np.interp(1.06, NOSE[:, 0], NOSE[:, 1])
    glow = nose_points(-0.004, np.array([[1.06, tall]]), turns)[0]
    glow[:, 1] = sheer(glow[:, 2]) + 0.012
    solid.tube(glow, 0.011, HEAD, "#ffe9c4", 6)
    blade = [(0.1, 1.17, 3.66), (-0.3, 1.5, 3.53), (-0.42, 2.0, 3.27)]
    solid.tube(blade, 0.012, RUBBER, "#101112", 5)
    for side in (-1, 1):
        arm = [(side * 1.05, 2.5, 2.0), (side * 1.24, 2.52, 2.16), (side * 1.27, 2.42, 2.2)]
        solid.tube(arm, 0.016, RUBBER, "#17191b", 6)
        solid.box((0.07, 0.17, 0.12), (side * 1.27, 2.35, 2.2), RUBBER, "#17191b", 0.02)
    solid.box((1.36, 0.27, 0.05), (0, 2.47, 2.73), RUBBER, "#0c0d0e", 0.012)


def cab(solid, glass):
    """The driver's place, behind a wall with a window."""
    floor = GROUND + 0.15
    plan = nose_points(0.08, np.array([[floor, 1.88]]))[0]
    plan[:, 1] = floor
    ring = np.concatenate([[(-1.12, floor, 1.2)], plan, [(1.12, floor, 1.2)]])
    solid.fill(ring, [], FLOOR, "#4c5049", (0, 1, 0))
    solid.box((2.2, 0.15, 0.02), (0, GROUND + 0.075, 1.19), PLAIN, YELLOW)
    room = np.concatenate([LINING[:, ::-1], (LINING[:-1, ::-1] * [-1, 1])[::-1]])
    a = np.linspace(0, np.pi / 2, 5)
    corner = lambda x, y, k: [(x + 0.1 * np.cos(t + k * np.pi / 2), y + 0.1 * np.sin(t + k * np.pi / 2)) for t in a]  # noqa: E731
    view = np.array([*corner(0.86, 2.14, 0), *corner(-0.86, 2.14, 1), *corner(-0.86, 1.26, 2), *corner(0.86, 1.26, 3)])
    for z, way, kind, colour in ((1.17, -1, WOOD, OAK), (1.21, 1, PLAIN, "#55574f")):
        flat = lambda ring, z=z: np.column_stack([ring, np.full(len(ring), z)])  # noqa: E731
        solid.fill(flat(room), [flat(view)], kind, colour, (0, 0, way))
    front, rear = (np.column_stack([view, np.full(len(view), z)]) for z in (1.17, 1.21))
    add(solid, strip(front, rear), PLAIN, "#3a3b38", lambda c: ([0, 1.7, 0] - c) * [1, 1, 0])
    glass.fill(np.column_stack([view, np.full(len(view), 1.19)]), [], GLASS, "#dfeee9", (0, 0, -1))
    solid.box((0.045, 1.98, 0.05), (0.12, 1.36, 1.17), METAL, STEEL, 0.01)
    solid.tube([(0.2, 1.0, 1.13), (0.2, 1.22, 1.13)], 0.012, METAL, STEEL, 6)
    desk = [
        (x, y, z)
        for x in (-0.86, 0.86)
        for y, z in ((0.62, 2.98), (1.12, 2.98), (1.12, 2.92), (0.98, 2.52), (0.93, 2.5), (0.7, 2.75))
    ]
    solid.hull(desk, PLAIN, "#35383a")
    for x, turn in ((-0.42, 0.22), (0.0, 0.0), (0.42, -0.22)):
        solid.box((0.34, 0.2, 0.025), (x, 1.13, 2.78), PLAIN, "#1b1d1f", 0.006, -0.5, turn)
        solid.box((0.3, 0.165, 0.006), (x, 1.142, 2.765), SCREEN, "#9fd0c4", 0, -0.5, turn)
    solid.tube([(0.36, 0.97, 2.56), (0.36, 1.08, 2.53)], 0.014, METAL, STEEL, 6)
    solid.lathe(
        [(0.0, 0.03), (0.026, 0.02), (0.03, 0), (0.02, -0.02)], (0.36, 1.1, 2.53), (0, 1, 0), RUBBER, "#101112", 10
    )
    solid.tube([(0, floor, 2.0), (0, floor + 0.4, 2.0)], 0.05, PLAIN, IRON, 10, caps=False)
    solid.lathe([(0.24, 0), (0.22, 0.03), (0.05, 0.05)], (0, floor, 2.0), (0, 1, 0), PLAIN, IRON, 14)
    solid.box((0.48, 0.09, 0.46), (0, floor + 0.42, 2.02), PLAIN, GREEN, 0.03)
    solid.box((0.46, 0.62, 0.09), (0, floor + 0.78, 1.76), PLAIN, GREEN, 0.03, -0.1)
    solid.box((0.27, 0.16, 0.08), (0, floor + 1.18, 1.72), PLAIN, GREEN, 0.03, -0.1)


def bay(solid, z0, z1):
    """Wheelchairs on the left, bikes and prams on the right."""
    mark = GROUND + 0.004
    for x0, x1, colour in ((0.28, 1.08, "#2f6d9a"), (-1.08, -0.3, "#2f7a5a")):
        solid.fill([(x0, mark, z0), (x1, mark, z0), (x1, mark, z1), (x0, mark, z1)], [], FLOOR, colour, (0, 1, 0))
    solid.box((0.46, 0.8, 0.07), (0.78, 1.02, z1 - 0.1), PLAIN, GREEN, 0.03, 0.06)
    solid.box((0.4, 0.22, 0.06), (0.78, 1.52, z1 - 0.1), PLAIN, GREEN, 0.025, 0.06)
    solid.box((0.05, 1.32, 0.05), (0.78, 0.98, z1 - 0.02), METAL, STEEL, 0.01)
    solid.tube([(1.05, 0.88, z0), (1.05, 0.88, z1 - 0.1)], 0.016, METAL, YELLOW, 8)
    for dz in (0.35, 0.82):
        solid.box((0.05, 0.42, 0.42), (1.08, 0.66, z0 + dz), WOOD, OAK, 0.012, 0, 0)
    solid.tube([(-1.06, 0.88, z0), (-1.06, 0.88, z1)], 0.016, METAL, YELLOW, 8)
    solid.box((0.16, 0.07, 0.9), (-1.0, 1.16, (z0 + z1) / 2), PLAIN, GREEN, 0.025)
    for dz in (0.3, 0.75, 1.2):
        hoop = [
            (-1.06, 0.36, z0 + dz),
            (-0.8, 0.36, z0 + dz),
            (-0.74, 0.5, z0 + dz),
            (-0.8, 0.68, z0 + dz),
            (-1.06, 0.72, z0 + dz),
        ]
        solid.tube(hoop, 0.011, METAL, STEEL, 6)
    a = np.arange(20) * 2 * np.pi / 20
    centre = np.array([0.68, mark + 0.002, (z0 + z1) / 2 - 0.1])
    wheel = [centre + [np.cos(t) * r - 0.04, 0, np.sin(t) * r] for r in (0.17, 0.135) for t in a[2:15]]
    n = len(a[2:15])
    wheel = np.array(wheel)
    add(solid, strip(wheel[:n], wheel[n:], closed=False), FLOOR, IVORY, (0, 1, 0))
    for (x, z), (u, v) in (((-0.03, 0.2), (0.04, 0.0)), ((0.04, 0.0), (-0.14, -0.02)), ((-0.14, -0.02), (-0.2, -0.19))):
        way = unit(np.array([u - x, 0, v - z]))
        off = np.array([way[2], 0, -way[0]]) * 0.02
        p, q = centre + [x, 0.001, z], centre + [u, 0.001, v]
        solid.fill([p - off, q - off, q + off, p + off], [], FLOOR, IVORY, (0, 1, 0))
    solid.lathe([(0.045, 0.001), (0, 0.002)], centre + [-0.02, 0, 0.27], (0, 1, 0), FLOOR, IVORY, 12)


def roof(solid, name, low, high):
    middle, long = (low + high) / 2, high - low
    for side in (-1, 1):
        slope = 0.75 if name == "cab" else 0.12
        foot = [(side * x, 2.8, z) for x in (0.76, 0.88) for z in (low + 0.12, high - 0.08)]
        crest = [(side * x, y, z) for x, y in ((0.74, 3.12), (0.79, 3.1)) for z in (low + 0.24, high - 0.2 - slope)]
        solid.hull(foot + crest, PAINT, "#ffffff")
    units = {"cab": [(middle - 0.6, 2.4)], "mid": [(-1.3, 1.9), (1.3, 1.9)], "bogie": [(1.75, 1.7)]}[name]
    for z, size in units:
        solid.box((1.3, 0.24, size), (0, 3.1, z), PLAIN, "#cfcabd", 0.04)
        for k in range(int(size / 0.2)):
            solid.box((1.0, 0.012, 0.09), (0, 3.222, z - size / 2 + 0.15 + k * 0.2), RUBBER, "#4d4f4f")
    solid.box((0.5, 0.05, long - 0.4), (0, 3.0, middle), PLAIN, "#bdb7a9")
    if name != "bogie":
        return
    for x in (-0.42, 0.42):
        for z in (-1.95, -0.75):
            solid.lathe(
                [(0.03, 0), (0.06, 0.04), (0.035, 0.07), (0.06, 0.1), (0.03, 0.14)],
                (x, 2.98, z),
                (0, 1, 0),
                PLAIN,
                "#7a3b26",
                10,
            )
        solid.tube([(x, 3.14, -2.05), (x, 3.14, -0.65)], 0.025, METAL, IRON, 6)
    for z in (-1.95, -0.75):
        solid.tube([(-0.42, 3.14, z), (0.42, 3.14, z)], 0.025, METAL, IRON, 6)
    knee, top = np.array([0, 3.62, 0.35]), np.array([0, 4.32, -1.2])
    solid.tube([(0, 3.17, -1.8), knee], 0.036, METAL, "#a3302a", 8)
    solid.tube([(0.12, 3.17, -1.75), knee + [0.05, -0.04, 0]], 0.012, METAL, IRON, 5)
    for x in (-1, 1):
        solid.tube([knee + [x * 0.05, 0, 0], top + [x * 0.34, 0, 0]], 0.02, METAL, "#a3302a", 6)
    solid.tube([top + [-0.4, 0, 0], top + [0.4, 0, 0]], 0.018, METAL, IRON, 6)
    for dz in (-0.16, 0.16):
        horn = [
            (-0.86, -0.17, dz),
            (-0.72, -0.02, dz),
            (-0.55, 0.05, dz),
            (0.55, 0.05, dz),
            (0.72, -0.02, dz),
            (0.86, -0.17, dz),
        ]
        solid.tube(np.array(horn) + top, 0.02, METAL, "#3b3e41", 6)
    for x in (-0.4, 0.4):
        solid.tube([top + [x, 0.04, -0.16], top + [x, 0.04, 0.16]], 0.012, METAL, IRON, 5)


def places(name):
    """Seats and strap places of a section: x, floor or seat height, z, and which way they face."""
    s = SECTIONS[name]
    lift = STEP if s["podium"] else 0
    seats = [[x, round(GROUND + lift + SEAT, 3), z, 180 * back] for z, back in s["rows"] for x in PAIRS]
    hang = []
    low, high = s["straps"]
    for k, z in enumerate(np.arange(low + 0.3, high, 0.62)):
        side = 1 if k % 2 else -1
        face = np.radians(90 * side)
        off = [REACH[0] * np.cos(face) + REACH[1] * np.sin(face), REACH[1] * np.cos(face) - REACH[0] * np.sin(face)]
        x = side * RAIL[0]
        if name != "bogie" and side * 0.3 > 0 or name == "bogie" and side < 0:
            hang.append([round(x - off[0], 3), GROUND, round(z - off[1], 3), 90 * side])
    return seats, hang


def straps_at(name):
    low, high = SECTIONS[name]["straps"]
    return [((1 if k % 2 else -1) * RAIL[0], z) for k, z in enumerate(np.arange(low + 0.3, high, 0.62))]


def section(name):
    """Near mesh, glass, and the plain one for far away."""
    spec = SECTIONS[name]
    solid, glass = Solid(), Solid()
    head = name == "cab"
    low = spec["ends"][0] + JOINT
    high = spec["ends"][1] if head else spec["ends"][1] - JOINT
    wells = [] if spec["bogie"] is None else [(spec["bogie"] - 1.32, spec["bogie"] + 1.32)]
    z = cuts((low, high), [*spec["doors"], *spec["windows"], *wells])
    for side in (-1, 1):
        outer, inner = Sheet(half(SKIN, z, side)), Sheet(half(LINING, z, side))
        panes = [(outer.cut((3, 4), c, 0.11), inner.cut((2, 3), c, 0.09)) for c in spans(z, spec["windows"])]
        doors = [
            (outer.cut((1, 4), c, [0, 0, 0.05, 0.05]), inner.cut((0, 3), c, [0, 0, 0.05, 0.05]))
            for c in spans(z, spec["doors"])
        ]
        for c in spans(z, wells):
            outer.cut((0, 1), c, [0, 0, 0.12, 0.12])
        faces, cells = outer.solid()
        band = cells[:, 0] == 3
        add(solid, faces[band], GLOSS, "#0d0f11", outward)
        add(solid, faces[~band], PAINT, "#ffffff", outward)
        faces, cells = inner.solid()
        lining(solid, faces, cells)
        for a, b in panes:
            opening(solid, glass, outer, inner, a, b, side)
        for a, b in doors:
            edge, back = outer.outline(a), inner.outline(b)
            middle = edge.mean(0)
            add(solid, strip(edge, back), PLAIN, YELLOW, lambda c, middle=middle: (middle - c) * [0, 1, 1])
        for a, b in spec["windows"]:
            if b - a > 1:
                solid.box((0.03, 0.035, b - a), (side * 1.135, 2.0, (a + b) / 2), RUBBER, "#2c2e30", 0.006)
        for a, b in spec["doors"]:
            solid.box((0.1, 0.022, b - a), (side * 1.15, GROUND - 0.004, (a + b) / 2), METAL, STEEL)
            for at in (a - 0.03, b + 0.03):
                solid.box((0.006, 0.6, 0.008), (side * 1.2, 0.64, at), RUBBER, "#3c0f0d")
            lamp = (side * 1.0, 2.43, (a + b) / 2)
            solid.box((0.05, 0.03, 0.5), lamp, LAMP, "#ffe3b0", 0.008)
        solid.tube(
            [(side * RAIL[0], RAIL[1], spec["straps"][0]), (side * RAIL[0], RAIL[1], spec["straps"][1])],
            0.015,
            METAL,
            STEEL,
            8,
        )
        for at in np.linspace(spec["straps"][0] + 0.1, spec["straps"][1] - 0.1, 4):
            solid.tube([(side * RAIL[0], RAIL[1], at), (side * RAIL[0], 2.56, at)], 0.009, METAL, STEEL, 6, caps=False)
        end = 1.17 if head else high
        for a in np.arange(low + 0.2, end - 0.5, 1.35):
            b = min(a + 1.25, end - 0.15)
            solid.box((0.11, 0.024, b - a), (side * 0.33, 2.55, (a + b) / 2), LAMP, "#fff1d6", 0.006)
    end = 1.18 if head else high
    grid = cuts((low, end), [spec["podium"]] if spec["podium"] else [], 0.4)
    wide = np.array([-1.13, -0.86, -0.62, -0.42, -0.21, 0, 0.19, 0.5, 0.82, 1.13])
    deck = np.stack(np.broadcast_arrays(wide[None], GROUND, grid[:, None]), 2)
    faces, cells = Sheet(deck).solid()
    aisle = (faces.mean(1)[:, 0] > -0.62) & (faces.mean(1)[:, 0] < 0.19)
    middle = faces.mean(1)[:, 2]
    a, b = spec["podium"] or (9, 9)
    faces = faces.copy()
    faces[~aisle & (middle > a) & (middle < b)] += [0, STEP, 0]
    add(solid, faces, FLOOR, "#6a6b62", (0, 1, 0))
    under = np.array([[(-1.15, 0.2, low), (1.15, 0.2, low), (1.15, 0.2, high), (-1.15, 0.2, high)]])
    solid.add(under[:, [0, 1, 2]], RUBBER, "#1a1b1d", (0, -1, 0)).add(
        under[:, [0, 2, 3]], RUBBER, "#1a1b1d", (0, -1, 0)
    )
    if spec["podium"]:
        a, b = spec["podium"]
        for x0, x1 in ((0.19, 1.13), (-1.13, -0.62)):
            edge = x0 if x0 > 0 else x1
            steps = cuts((a, b), [], 0.4)
            for z0, z1 in zip(steps, steps[1:], strict=False):
                riser = [(edge, GROUND, z0), (edge, GROUND + STEP, z0), (edge, GROUND + STEP, z1), (edge, GROUND, z1)]
                solid.fill(riser, [], PLAIN, "#55574f", (-1 if edge > 0 else 1, 0, 0))
            for z0, way in ((a, -1), (b, 1)):
                step = [(x0, GROUND, z0), (x1, GROUND, z0), (x1, GROUND + STEP, z0), (x0, GROUND + STEP, z0)]
                solid.fill(step, [], PLAIN, "#55574f", (0, 0, way))
            solid.box((0.03, 0.012, b - a), (edge, GROUND + STEP, (a + b) / 2), PLAIN, YELLOW)
    lift = STEP if spec["podium"] else 0
    for at, back in spec["rows"]:
        for x, handle in zip(PAIRS, (0, -1, 1), strict=True):
            seat(solid, x, GROUND + lift, at, back, handle * (-1 if back else 1))
    for x, at in spec["poles"]:
        raised = spec["podium"] and spec["podium"][0] < at < spec["podium"][1] and not -0.62 < x < 0.19
        pole(solid, x, at, GROUND + (STEP if raised else 0))
    for x, at in straps_at(name):
        strap(solid, x, at)
    if name == "mid":
        for x in (-1, 1):
            screen(solid, x, -0.8)
            screen(solid, x, 0.8)
        bay(solid, 0.88, 2.52)
    if head:
        for x in (-1, 1):
            screen(solid, x, -0.42)
        nose(solid, glass)
        cab(solid, glass)
    if spec["bogie"] is not None:
        bogie(solid, spec["bogie"])
    ends(solid, low, -1)
    if not head:
        ends(solid, high, 1)
    roof(solid, name, low, high)
    for at in [low + 0.35, *([] if head else [high - 0.35])]:
        solid.box((0.9, 0.2, 0.09), (0, 2.42, at), PLAIN, "#1c1e20", 0.015)
    return solid, glass, plain(name, spec)


def plain(name, spec):
    """The same shape in a few hundred triangles, and its shell without the panes for the shadow."""
    far, shade = Solid(), Solid()
    head = name == "cab"
    low, high = spec["ends"]
    rows = SKIN[[0, 3, 4, 5, 7, 9]]
    z = cuts((low, high), [*spec["doors"], *spec["windows"]], 9)
    for side in (-1, 1):
        sheet = Sheet(half(rows, z, side))
        faces, cells = sheet.solid()
        middle = (z[cells[:, 1]] + z[cells[:, 1] + 1]) / 2
        open_ = np.zeros(len(cells), bool)
        for a, b in [*spec["doors"], *spec["windows"]]:
            open_ |= (middle > a) & (middle < b) & (cells[:, 0] == 1)
        band = (cells[:, 0] == 1) & ~open_
        add(far, faces[open_], WINDOW, "#1b2328", outward)
        add(far, faces[band], GLOSS, "#0d0f11", outward)
        add(far, faces[(cells[:, 0] != 1)], PAINT, "#ffffff", outward)
        add(shade, faces[~open_], PLAIN, "#ffffff", outward)
    if head:
        turns = np.radians([-90, -68, -44, -20, 20, 44, 68, 90])
        sheet = Sheet(nose_points(0, NOSE[[0, 3, 4, 6, 8, 10, 12]], turns))
        faces, cells = sheet.solid()
        view = (cells[:, 0] >= 2) & (cells[:, 0] < 4) & (cells[:, 1] > 0) & (cells[:, 1] < 6)
        away = ("from", (0, 1.4, 1.15))
        far.add(faces[view], WINDOW, "#1b2328", away)
        far.add(faces[~view], PAINT, "#ffffff", away)
        shade.add(faces[~view], PLAIN, "#ffffff", away)
        for x in (-1, 1):
            far.box((0.16, 0.16, 0.06), (x * 0.86, 0.68, 3.2), HEAD, "#ffffff", 0, 0, x * 0.7)
    top = 1.75 if head else high
    far.box((1.6, 0.26, top - low - 0.5), (0, 3.02, (low + top) / 2), PLAIN, "#d8d2c4")
    if name == "bogie":
        far.tube([(0, 3.1, -1.8), (0, 3.62, 0.35), (0, 4.32, -1.2)], 0.05, METAL, "#a3302a", 3)
        far.box((1.7, 0.06, 0.3), (0, 4.34, -1.2), METAL, IRON)
    for solid in (far, shade):
        floor = [(-1.1, 0.2, low), (1.1, 0.2, low), (1.1, 0.2, high), (-1.1, 0.2, high)]
        solid.fill(floor, [], RUBBER, "#1a1b1d", (0, -1, 0))
    return far, shade


LEAF = 0.65


def door():
    """One leaf, the same from both ends, so it serves either side."""
    solid, glass = Solid(), Solid()
    lean = lambda y: -np.interp(y, [0.95, 2.35], [0, 0.06])  # noqa: E731
    y = np.array([0.365, 0.62, 0.95, 2.24, 2.335])
    z = np.array([-LEAF / 2 + 0.004, -LEAF / 2 + 0.07, 0, LEAF / 2 - 0.07, LEAF / 2 - 0.004])
    sheets = []
    for deep in (0.0, 0.036):
        points = np.stack(np.broadcast_arrays((lean(y) - deep)[:, None], y[:, None], z[None]), 2)
        sheet = Sheet(points)
        hole = sheet.cut((1, 3), (1, 3), 0.075)
        faces, cells = sheet.solid()
        way = (1, 0, 0) if deep == 0 else (-1, 0, 0)
        low = cells[:, 0] == 0
        add(solid, faces[low], PAINT if deep == 0 else WOOD, "#ffffff" if deep == 0 else OAK, way)
        add(solid, faces[~low], GLOSS if deep == 0 else PLAIN, "#0d0f11" if deep == 0 else IRON, way)
        sheets.append((sheet, hole))
    (front, a), (back, b) = sheets
    middle = front.outline(a).mean(0)
    add(solid, strip(front.outline(a), back.outline(b)), RUBBER, "#17191b", lambda c: (middle - c) * [0, 1, 1])
    pane = front.pane(a) - [0.016, 0, 0]
    add(glass, pane, GLASS, "#dfeee9", (1, 0, 0))
    for sheet_z in (0, -1):
        edge = [np.array([s.points[i, sheet_z] for i in range(len(y))]) for s, _ in sheets]
        add(solid, strip(edge[0], edge[1], closed=False), RUBBER, "#101112", (0, 0, 1 if sheet_z else -1))
    solid.box((0.04, 0.02, LEAF - 0.01), (-0.018, 0.362, 0), RUBBER, "#101112")
    solid.tube(
        [(-0.05, 0.85, 0.16), (-0.085, 0.88, 0.16), (-0.1, 1.35, 0.16), (-0.075, 1.42, 0.16)], 0.013, METAL, YELLOW, 8
    )
    solid.tube(
        [(-0.05, 0.85, -0.16), (-0.085, 0.88, -0.16), (-0.1, 1.35, -0.16), (-0.075, 1.42, -0.16)],
        0.013,
        METAL,
        YELLOW,
        8,
    )
    return solid, glass


def bellows():
    """Folds between two sections; the page bends them, so z runs from one end wall to the other."""
    solid = Solid()
    folds = 9
    wide, high, r = 1.1, 2.86, 0.34
    a = np.linspace(0, np.pi / 2, 6)
    right = [(wide - r + r * np.cos(t), high - r + r * np.sin(t)) for t in a]
    ring = np.array([(wide, 0.26), (wide, 0.95), (wide, 1.7), *right])
    ring = np.concatenate([ring, (ring * [-1, 1])[::-1]])
    middle = np.array([0, 1.5])
    z = np.linspace(-JOINT, JOINT, folds * 2 + 1)
    for path, depth, kind, colour, way in (
        (ring, 0.05, RUBBER, "#3a3c40", outward),
        (portal(GROUND) * [1.01, 1.004], -0.035, RUBBER, "#6b6a63", inwards),
    ):
        out = unit(path - middle)
        points = np.array(
            [np.column_stack([path - out * depth * (k % 2), np.full(len(path), at)]) for k, at in enumerate(z)]
        )
        add(solid, Sheet(points).solid()[0], kind, colour, way)
    a = np.arange(24) * 2 * np.pi / 24
    plate = np.column_stack([np.cos(a) * 0.76, np.full(24, GROUND + 0.006), np.sin(a) * 0.3])
    solid.fill(plate, [], PLAIN, "#7c7d77", (0, 1, 0))
    return solid


def capped(solid):
    """What the light meets while it is baked: lamps spread over the ceiling, ends closed."""
    faces, kinds, _ = solid.soup()
    centre = faces.mean(1)
    kinds = kinds.copy()
    flat = np.abs(np.cross(faces[:, 1] - faces[:, 0], faces[:, 2] - faces[:, 0]) @ [0, 1, 0]) > 1e-4
    kinds[flat & (np.abs(centre[:, 1] - 2.56) < 0.03) & (np.abs(centre[:, 0]) < 0.72)] = LAMP
    return faces, kinds


def main():
    meshes, sizes = {}, {}
    for name in SECTIONS:
        solid, glass, (far, shade) = section(name)
        flag = 1 if name == "cab" else 0
        meshes[name] = mesh(solid, extra=flag, against=capped(solid))
        meshes[f"{name}-glass"] = mesh(glass, extra=flag)
        meshes[f"{name}-far"] = mesh(far, extra=flag)
        meshes[f"{name}-shade"] = mesh(shade)
    leaf, pane = door()
    meshes["door"], meshes["door-glass"] = mesh(leaf), mesh(pane)
    meshes["bellows"] = mesh(bellows(), (0.5, 0.18))
    OUT.mkdir(parents=True, exist_ok=True)
    glb(meshes, OUT / "tram.glb")
    order = [["cab", 0], ["mid", 0], ["bogie", 0], ["mid", 180], ["cab", 180]]
    ahead = [12.3, 5.8, 0, -5.8, -12.3]
    spec = {
        "tram": {
            "long": 32,
            "wide": 2.4,
            "floor": GROUND,
            "sheer": SHEER,
            "leaf": LEAF,
            "joint": JOINT,
            "sections": [
                {"part": part, "turn": turn, "ahead": a} for (part, turn), a in zip(order, ahead, strict=True)
            ],
            "parts": {
                name: {
                    "ends": s["ends"],
                    "doors": [round((a + b) / 2, 3) for a, b in s["doors"]],
                    "seats": places(name)[0],
                    "straps": places(name)[1],
                    "bays": [[0.72, GROUND, 1.55, 180]] if name == "mid" else [],
                    "driver": [0, 0.965, 2.05, 0] if name == "cab" else None,
                    "boards": {"cab": [-1.41], "mid": [1.84], "bogie": []}[name],
                    "room": [
                        -0.98,
                        0.98,
                        GROUND + 0.3,
                        2.42,
                        s["ends"][0] + 0.3,
                        (1.05 if name == "cab" else s["ends"][1] - 0.3),
                    ],
                }
                for name, s in SECTIONS.items()
            },
        }
    }
    (OUT / "vehicles.json").write_text(json.dumps(spec, indent=1) + "\n")
    for name, m in meshes.items():
        sizes[name] = (len(m["index"]), len(m["rows"]))
    print(sizes, (OUT / "tram.glb").stat().st_size)


if __name__ == "__main__":
    main()
