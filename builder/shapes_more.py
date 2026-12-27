import numpy as np
import shapely
from made import CLOTH, GLASS, GLOW, PAINT, PRINT, TINT, WOOD, _mesh
from mesh import Mesh
from shapes_today import ASH, CEDAR, DARKWOOD, FLAT, IRON
from solids import about, bars, bent, blocks, lathe, paint, sawn, skin, slab, tube, unit, varied

GALV = "#8d9496"


def foot(m, x=0.0, z=0.0, r=0.03, colour=GALV):
    lathe(m, PAINT, [(r * 2.4, 0), (r * 2.4, 0.012), (r * 1.3, 0.018), (r * 1.15, 0.04)], colour, 14, (x, 0, z))


def sign(m, w, h, at, colour, slot=PAINT, thick=0.004, soft=0.012, turn=None):
    sawn(
        m, slot, shapely.box(-w / 2, -h / 2, w / 2, h / 2).buffer(-soft).buffer(soft, 4), thick, colour, at, turn, 0.001
    )


def board():
    m = Mesh()
    for x in (-0.62, 0.62):
        slab(m, WOOD, (x - 0.045, 0, -0.045), (x + 0.045, 1.95, 0.045), CEDAR, 0.008)
    slab(m, PAINT, (-0.575, 0.78, -0.022), (0.575, 1.72, 0.022), "#2f3a36", 0.006)
    slab(m, PAINT, (-0.52, 0.83, 0.021), (0.52, 1.67, 0.026), "#ece7d8", 0.002)
    slab(m, PAINT, (-0.47, 1.53, 0.0255), (0.2, 1.6, 0.0275), "#37524a", 0.001)
    slab(m, PAINT, (-0.47, 1.0, 0.0255), (0.02, 1.45, 0.0275), "#8fa98c", 0.001)
    slab(m, PAINT, (-0.4, 1.05, 0.027), (-0.2, 1.3, 0.0285), "#c9b27a", 0.001)
    slab(m, PAINT, (-0.16, 1.12, 0.027), (-0.03, 1.4, 0.0285), "#7d98a8", 0.001)
    for k in range(9):
        slab(
            m,
            PAINT,
            (0.08, 1.42 - k * 0.052, 0.0255),
            (0.46 - (k % 3) * 0.05, 1.432 - k * 0.052, 0.0272),
            "#5b625f",
            0.0005,
        )
    blocks(
        m,
        WOOD,
        (1.5, 0.03, 0.2),
        [(0, 2.02, 0.07), (0, 2.02, -0.07)],
        DARKWOOD,
        0.005,
        [about([1, 0, 0], 0.32), about([1, 0, 0], -0.32)],
    )
    return m


def guidepost():
    m = Mesh()
    slab(m, WOOD, (-0.05, 0, -0.05), (0.05, 2.35, 0.05), CEDAR, 0.01)
    lathe(m, PAINT, [(0.055, 2.35), (0.055, 2.37), (0.0005, 2.4)], "#37524a", 12)
    for k, (y, a) in enumerate(((2.16, 0.2), (1.98, 1.75), (1.8, -1.2))):
        t = about([0, 1, 0], a)
        p = shapely.Polygon([(0.05, -0.065), (0.62, -0.065), (0.71, 0), (0.62, 0.065), (0.05, 0.065)])
        sawn(m, WOOD, p, 0.026, ASH, (0, y, 0), t, 0.004)
        for s in (1, -1):
            sawn(
                m,
                PAINT,
                shapely.box(0.14, -0.02, 0.54 - 0.07 * k, 0.02),
                0.003,
                "#37524a",
                tuple(np.array([0, y, 0]) + t @ np.array([0, 0, s * 0.0145])),
                t,
                0.0005,
            )
    return m


def lettered(m, w, h, at, turn=None, flip=False):
    q = np.array([[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]])
    t = np.eye(3) if turn is None else turn
    v = np.zeros((4, 14))
    v[:, :3] = q @ t.T + np.asarray(at)
    v[:, 3:6] = t @ np.array([0, 0, 1.0])
    v[:, 6] = 1
    v[:, 11:] = 1
    uv = np.array([[0, 0], [1, 0], [1, 1], [0, 1.0]])
    v[:, _mesh.UV] = uv
    m.put(PRINT, v, np.array([[0, 1, 2], [0, 2, 3]]))
    return m


def sign_post():
    m = Mesh()
    tube(m, PAINT, [(0, 0, 0), (0, 2.6, 0)], 0.028, GALV, 12)
    foot(m)
    lathe(m, PAINT, [(0.034, 2.54), (0.034, 2.98), (0.0005, 2.99)], GALV, 12)
    return m


def street_blade():
    m = Mesh()
    B = "#1c3f6b"
    sawn(
        m,
        PAINT,
        shapely.box(0.035, -0.085, 0.99, 0.085).buffer(-0.015).buffer(0.015, 4),
        0.006,
        B,
        (0, 0, 0),
        None,
        0.001,
    )
    lettered(m, 0.93, 0.145, (0.5125, 0, 0.0045))
    lettered(m, 0.93, 0.145, (0.5125, 0, -0.0045), about([0, 1, 0], np.pi))
    return m


def flagpole():
    m = Mesh()
    lathe(
        m,
        PAINT,
        [(0.17, 0), (0.17, 0.03), (0.1, 0.05), (0.085, 0.18), (0.062, 0.2), (0.058, 2.5), (0.036, 8.9), (0.03, 9.0)],
        "#e4e4df",
        18,
    )
    lathe(m, PAINT, [(0.012, 9.0), (0.055, 9.03), (0.07, 9.09), (0.055, 9.15), (0.0005, 9.17)], "#b8923a", 14)
    return m


def flag():
    m = Mesh()
    L, H = 1.8, 0.9
    u = np.r_[np.linspace(0, 0.25, 8), np.linspace(0.25, 0.75, 15)[1:], np.linspace(0.75, 1, 8)[1:]]
    v = np.linspace(0, 1, 11)
    U, V = np.meshgrid(u, v, indexing="ij")
    wave = 0.12 * np.sin(U * 9 + V * 1.2) * U + 0.05 * np.sin(U * 17 - V * 2) * U
    X = 0.045 + U * L * 0.965
    Y = 8.85 - (1 - V) * H - 0.10 * U**1.6 - 0.02 * np.sin(U * 8) * U
    P = np.stack([X, Y, wave], -1)
    leaf = shapely.Polygon(
        [
            (0, 0.42),
            (-0.06, 0.31),
            (-0.13, 0.35),
            (-0.10, 0.14),
            (-0.2, 0.25),
            (-0.22, 0.19),
            (-0.34, 0.21),
            (-0.29, 0.09),
            (-0.34, 0.05),
            (-0.15, -0.1),
            (-0.17, -0.17),
            (-0.015, -0.15),
            (-0.015, -0.34),
            (0.015, -0.34),
            (0.015, -0.15),
            (0.17, -0.17),
            (0.15, -0.1),
            (0.34, 0.05),
            (0.29, 0.09),
            (0.34, 0.21),
            (0.22, 0.19),
            (0.2, 0.25),
            (0.1, 0.14),
            (0.13, 0.35),
            (0.06, 0.31),
        ]
    )
    for lo, hi, c in ((0, 8, "#c8161d"), (7, 22, "#f2f0ea"), (21, 29, "#c8161d")):
        skin(m, CLOTH, P[lo:hi], c)
    c = []
    for s in (1, -1):
        pts = np.array(shapely.segmentize(leaf, 0.05).exterior.coords) * 0.95
        tri = shapely.constrained_delaunay_triangles(shapely.Polygon(pts)).geoms
        for t in tri:
            q = np.array(t.exterior.coords)[:3]
            uu = 0.5 + q[:, 0] * H / L
            vv = 0.5 + q[:, 1] * 0.98
            w = 0.12 * np.sin(uu * 9 + vv * 1.2) * uu + 0.05 * np.sin(uu * 17 - vv * 2) * uu + s * 0.004
            R = np.stack(
                [0.045 + uu * L * 0.965, 8.85 - (1 - vv) * H - 0.10 * uu**1.6 - 0.02 * np.sin(uu * 8) * uu, w], 1
            )
            c.append(R if s > 0 else R[::-1])
    c = np.array(c)
    n = unit(np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]))
    r = np.zeros((len(c) * 3, 14))
    r[:, :3] = c.reshape(-1, 3)
    r[:, 3:6] = np.repeat(n, 3, 0)
    r[:, 6] = 1
    r[:, 11:] = paint(CLOTH, "#c8161d")
    m.put(CLOTH, r, np.arange(len(r)).reshape(-1, 3))
    return m


def drinking():
    m = Mesh()
    G = "#3d5a52"
    lathe(
        m,
        PAINT,
        [(0.17, 0), (0.17, 0.025), (0.1, 0.05), (0.085, 0.12), (0.08, 0.78), (0.12, 0.84), (0.12, 0.86)],
        G,
        20,
    )
    lathe(
        m,
        PAINT,
        [(0.05, 0.84), (0.16, 0.88), (0.19, 0.93), (0.185, 0.945), (0.15, 0.91), (0.02, 0.885), (0.0005, 0.884)],
        "#c6cbcb",
        26,
    )
    tube(m, PAINT, bent([(-0.13, 0.9, 0), (-0.13, 0.99, 0), (-0.09, 1.01, 0)], 4), 0.011, "#c6cbcb", 8)
    lathe(m, PAINT, [(0.022, 0), (0.022, 0.012), (0.0005, 0.014)], "#c6cbcb", 12, (0, 0.75, 0.083), FLAT)
    return m


def plinth(m, w, h, colour="#9d958a", slot="concrete"):
    slab(m, slot, (-w / 2 - 0.08, 0, -w / 2 - 0.08), (w / 2 + 0.08, 0.12, w / 2 + 0.08), colour, 0.015)
    slab(m, slot, (-w / 2, 0.12, -w / 2), (w / 2, h - 0.06, w / 2), colour, 0.015)
    slab(m, slot, (-w / 2 - 0.05, h - 0.06, -w / 2 - 0.05), (w / 2 + 0.05, h, w / 2 + 0.05), colour, 0.015)
    k = min(w * 0.4, 0.3)
    slab(m, PAINT, (-k, h - 0.06 - k * 0.42, w / 2 - 0.002), (k, h - 0.075, w / 2 + 0.01), "#4c3b22", 0.003)
    lettered(m, k * 1.86, k * 1.86 * 0.156, (0, h - 0.0675 - k * 0.21, w / 2 + 0.0112))


BRONZE = "#5d4a33"
PATINA = "#4d6a5c"


def ribbon(m, path, wide, thick, colour, twist=0.0):
    p = np.asarray(path, float)
    t = unit(np.gradient(p, axis=0))
    up = np.array([0, 0, 1.0])
    side = unit(np.cross(t, up) + 1e-9)
    nor = unit(np.cross(side, t))
    a = np.linspace(0, twist, len(p))[:, None]
    s = side * np.cos(a) + nor * np.sin(a)
    n = np.cross(t, s)
    w = np.broadcast_to(np.asarray(wide, float), (len(p),))[:, None]
    ring = np.stack(
        [
            p + s * w / 2 + n * thick / 2,
            p - s * w / 2 + n * thick / 2,
            p - s * w / 2 - n * thick / 2,
            p + s * w / 2 - n * thick / 2,
            p + s * w / 2 + n * thick / 2,
        ],
        1,
    )
    for k in range(4):
        skin(m, PAINT, ring[:, k : k + 2], colour)
    return m


def art_loop():
    m = Mesh()
    plinth(m, 0.9, 0.55)
    a = np.linspace(0, 2 * np.pi, 65)
    p = np.stack(
        [np.sin(a) * 0.62, 1.42 + np.sin(a * 2) * 0.28 - np.cos(a) * 0.58, np.cos(a) * 0.0 + np.sin(a * 2 + 0.6) * 0.2],
        1,
    )
    tube(m, PAINT, p[:-1], 0.085, PATINA, 14, closed=True)
    return m


def art_stones():
    m = Mesh()
    dice = np.random.default_rng(12)
    y = 0.0
    for k, (w, h) in enumerate(((0.8, 0.42), (0.62, 0.36), (0.7, 0.3), (0.42, 0.34), (0.3, 0.24))):
        t = np.linspace(0, 1, 13)
        r = np.maximum(0.004, (1 - np.abs(2 * t - 1) ** 2.6) ** 0.5 + 0.28 * (t < 0.04)) * w / 2
        z = t * h
        lathe(
            m,
            "concrete",
            list(zip(r, y + z)),
            varied(dice, "#8f8a80", 1, 0.12)[0],
            28,
            (dice.normal(0, 0.03), 0, dice.normal(0, 0.03)),
        )
        y += h * 0.96
    return m


def art_sail():
    m = Mesh()
    plinth(m, 0.8, 0.4)
    for k, (h, w, z) in enumerate(((2.1, 0.7, -0.12), (1.6, 0.55, 0.08), (1.15, 0.42, 0.24))):
        t = np.linspace(0, 1, 21)
        ribbon(
            m,
            np.stack([(0.18 - 0.5 * t**2) * (1 if k % 2 else -1) + 0.05 * k, 0.38 + t * h, np.full(21, z)], 1),
            w * (1 - t) ** 0.7 + 0.02,
            0.022,
            (BRONZE, "#75603f", BRONZE)[k],
        )
    return m


def art_figure():
    m = Mesh()
    plinth(m, 0.75, 0.95)
    lathe(
        m,
        PAINT,
        [
            (0.27, 0.95),
            (0.255, 1.0),
            (0.2, 1.35),
            (0.17, 1.75),
            (0.2, 1.95),
            (0.235, 2.2),
            (0.21, 2.36),
            (0.09, 2.45),
            (0.06, 2.5),
            (0.075, 2.56),
            (0.1, 2.65),
            (0.085, 2.75),
            (0.04, 2.8),
            (0.0005, 2.81),
        ],
        BRONZE,
        22,
    )
    return m


def art_bust():
    m = Mesh()
    plinth(m, 0.5, 1.35)
    lathe(
        m,
        PAINT,
        [
            (0.1, 1.35),
            (0.11, 1.38),
            (0.09, 1.42),
            (0.23, 1.52),
            (0.215, 1.62),
            (0.08, 1.7),
            (0.065, 1.75),
            (0.09, 1.82),
            (0.105, 1.92),
            (0.085, 2.02),
            (0.04, 2.07),
            (0.0005, 2.08),
        ],
        BRONZE,
        22,
    )
    return m


def plaque():
    m = Mesh()
    slab(m, "concrete", (-0.42, 0, -0.26), (0.42, 0.5, 0.26), "#a39c90", 0.03)
    about([1, 0, 0], 0.0)
    blocks(m, PAINT, (0.62, 0.015, 0.38), [(0, 0.515, 0)], "#6d5532", 0.004)
    lettered(m, 0.58, 0.0905, (0, 0.5235, 0), about([1, 0, 0], -np.pi / 2))
    return m


def swing():
    m = Mesh()
    T = "#c8483a"
    for x in (-1.9, 1.9):
        for s in (-1, 1):
            bars(m, WOOD, [(x, 2.35, 0)], [(x + np.sign(x) * 0.12, 0, s * 1.05)], 0.1, 0.1, CEDAR, 0.012, (1, 0, 0))
    tube(m, PAINT, [(-2.02, 2.38, 0), (2.02, 2.38, 0)], 0.045, "#3d5a52", 14)
    for x in (-0.95, 0.95):
        for s in (-1, 1):
            tube(m, PAINT, [(x + s * 0.22, 2.36, 0), (x + s * 0.23, 0.5, 0.02)], 0.008, "#5b6265", 6, caps=False)
        q = np.linspace(-1, 1, 9)
        skin(
            m,
            PAINT,
            np.stack([np.stack([q * 0.23, 0.5 - 0.03 * (1 - q**2), np.full(9, z)], 1) for z in (-0.09, 0.09)]),
            T,
        )
        skin(
            m,
            PAINT,
            np.stack([np.stack([q * 0.23, 0.485 - 0.03 * (1 - q**2), np.full(9, z)], 1) for z in (0.09, -0.09)]),
            T,
        )
    return m


def slide():
    m = Mesh()
    Y = "#d99a24"
    for x in (-0.45, 0.45):
        for z in (-1.5, -0.7):
            slab(m, WOOD, (x - 0.05, 0, z - 0.05), (x + 0.05, 2.35 if z < -1 else 2.35, z + 0.05), CEDAR, 0.01)
    slab(m, WOOD, (-0.5, 1.36, -1.55), (0.5, 1.41, -0.65), ASH, 0.008)
    blocks(m, WOOD, (0.06, 0.09, 0.8), [(x, y, -1.1) for x in (-0.45, 0.45) for y in (1.75, 2.05)], CEDAR, 0.008)
    blocks(m, WOOD, (0.8, 0.05, 0.09), [(0, k * 0.27 + 0.27, -1.62 - 0.0 * k) for k in range(4)], ASH, 0.008)
    blocks(
        m,
        WOOD,
        (1.2, 0.04, 0.75),
        [(0, 2.55, -1.37), (0, 2.55, -0.83)],
        "#3d5a52",
        0.008,
        [about([1, 0, 0], -0.5), about([1, 0, 0], 0.5)],
    )
    t = np.linspace(0, 1, 17)
    y = 1.41 - 1.16 * (t**1.0) * 1.0 + 0.0 * t
    y = np.interp(t, [0, 0.08, 0.82, 1], [1.41, 1.38, 0.33, 0.3])
    z = -0.66 + t * 2.4
    q = np.array([-0.27, -0.27, -0.23, 0, 0.23, 0.27, 0.27])
    up = np.array([0.17, 0.05, 0.0, -0.01, 0.0, 0.05, 0.17])
    s = np.stack([np.stack([q, np.full(7, b) + up, np.full(7, c)], 1) for b, c in zip(y, z)])
    skin(m, PAINT, s, Y)
    skin(m, PAINT, (s - [0, 0.018, 0])[:, ::-1], Y)
    [slab(m, WOOD, (x - 0.03, 0, 1.5), (x + 0.03, 0.3, 1.56), CEDAR, 0.004) for x in (-0.2, 0.2)]
    return m


def climber():
    m = Mesh()
    a = np.arange(6) * np.pi / 3
    c = ["#c8483a", "#d99a24", "#3f7f8c"]
    for k, b in enumerate(a):
        bars(
            m,
            WOOD,
            [(np.cos(b) * 0.25, 1.95, np.sin(b) * 0.25)],
            [(np.cos(b) * 1.25, 0, np.sin(b) * 1.25)],
            0.09,
            0.09,
            CEDAR,
            0.012,
        )
    for y, r in ((0.45, 1.03), (0.9, 0.79), (1.35, 0.56), (1.8, 0.33)):
        for k in range(6):
            p, q = (np.array([np.cos(b) * r, y, np.sin(b) * r]) for b in (a[k], a[(k + 1) % 6]))
            tube(m, PAINT, [p, q], 0.019, c[(k + int(y * 2)) % 3], 8)
    return m


def springer():
    m = Mesh()
    h = np.linspace(0, 5 * 2 * np.pi, 71)
    tube(m, PAINT, np.stack([np.cos(h) * 0.08, 0.02 + h / h[-1] * 0.33, np.sin(h) * 0.08], 1), 0.013, "#4b5254", 7)
    body = (
        shapely.Polygon(
            [
                (-0.42, 0.42),
                (-0.34, 0.36),
                (0.3, 0.36),
                (0.44, 0.5),
                (0.55, 0.72),
                (0.48, 0.86),
                (0.36, 0.84),
                (0.26, 0.62),
                (-0.2, 0.58),
                (-0.36, 0.72),
                (-0.46, 0.66),
            ]
        )
        .buffer(-0.03)
        .buffer(0.03, 4)
    )
    for x in (-0.09, 0.09):
        sawn(m, PAINT, body, 0.03, "#3f7f8c", (x, 0, 0), about([0, 1, 0], -np.pi / 2), 0.006)
    slab(m, WOOD, (-0.14, 0.585, -0.2), (0.14, 0.62, 0.16), ASH, 0.01)
    tube(m, PAINT, [(-0.22, 0.7, 0.3), (0.22, 0.7, 0.3)], 0.016, "#d99a24", 8)
    return m


def sandbox():
    m = Mesh()
    [slab(m, WOOD, (-1.4, 0, z - 0.09), (1.4, 0.3, z + 0.09), CEDAR, 0.012) for z in (-1.31, 1.31)]
    [slab(m, WOOD, (x - 0.09, 0, -1.22), (x + 0.09, 0.3, 1.22), CEDAR, 0.012) for x in (-1.31, 1.31)]
    n = 15
    g = np.linspace(-1.23, 1.23, n)
    X, Z = np.meshgrid(g, g, indexing="ij")
    Y = 0.17 + 0.05 * np.sin(X * 3.1) * np.cos(Z * 2.7) + 0.03 * np.sin(X * 7 + Z * 5)
    skin(m, PAINT, np.stack([X, Y, Z], -1)[:, ::-1], "#cdb98a")
    return m


def charger():
    m = Mesh()
    slab(m, PAINT, (-0.17, 0, -0.13), (0.17, 1.5, 0.13), "#e9ebe7", 0.03)
    slab(m, PAINT, (-0.172, 0.0, -0.132), (0.172, 0.14, 0.132), "#3a4043", 0.01)
    slab(m, GLASS, (-0.11, 1.18, 0.126), (0.11, 1.36, 0.133), "#20303a", 0.003)
    slab(m, GLOW, (-0.11, 1.41, 0.127), (0.11, 1.425, 0.133), "#bfe8c9", 0.002)
    slab(m, PAINT, (-0.05, 0.82, 0.125), (0.05, 0.98, 0.17), "#24292b", 0.01)
    tube(
        m,
        PAINT,
        bent([(0, 0.84, 0.16), (0, 0.55, 0.24), (0.12, 0.4, 0.2), (0.17, 0.62, 0.13), (0.18, 0.9, 0.08)], 8),
        0.014,
        "#24292b",
        8,
    )
    return m


def repair():
    m = Mesh()
    slab(m, PAINT, (-0.09, 0, -0.06), (0.09, 1.55, 0.06), "#2f6f86", 0.015)
    slab(m, PAINT, (-0.17, 0, -0.17), (0.17, 0.015, 0.17), "#2f6f86", 0.004)
    tube(m, PAINT, bent([(-0.05, 1.38, 0.05), (-0.05, 1.38, 0.3), (-0.05, 1.44, 0.36)], 4), 0.018, IRON, 10)
    tube(m, PAINT, bent([(0.05, 1.38, 0.05), (0.05, 1.38, 0.3), (0.05, 1.44, 0.36)], 4), 0.018, IRON, 10)
    tube(m, PAINT, [(0.13, 0, 0), (0.13, 0.95, 0)], 0.024, IRON, 10)
    tube(m, PAINT, [(0.02, 0.97, 0), (0.24, 0.97, 0)], 0.015, IRON, 8)
    return m


def bookcase():
    m = Mesh()
    slab(m, WOOD, (-0.045, 0, -0.045), (0.045, 1.02, 0.045), CEDAR, 0.008)
    slab(m, TINT, (-0.3, 1.0, -0.2), (0.3, 1.6, 0.2), "#ffffff", 0.012)
    slab(m, PAINT, (-0.25, 1.05, 0.196), (0.25, 1.55, 0.206), "#efe6d2", 0.003)
    x = -0.22
    dice = np.random.default_rng(2)
    C = ["#8c2f28", "#2f5a6b", "#c79a3a", "#4b6b34", "#d9cdb4", "#5d3a46"]
    for row in (1.07, 1.31):
        x = -0.225
        while x < 0.2:
            w = dice.uniform(0.02, 0.045)
            h = dice.uniform(0.15, 0.21)
            slab(m, PAINT, (x, row, 0.2055), (x + w - 0.004, row + h, 0.2095), C[dice.integers(6)], 0.001)
            x += w
    slab(m, GLASS, (-0.24, 1.06, 0.2115), (0.24, 1.54, 0.2145), "#c9d6d4", 0.001) if False else None
    blocks(
        m,
        WOOD,
        (0.76, 0.025, 0.34),
        [(0, 1.69, 0.13), (0, 1.69, -0.13)],
        DARKWOOD,
        0.005,
        [about([1, 0, 0], 0.55), about([1, 0, 0], -0.55)],
    )
    return m


def recycling():
    m = Mesh()
    for k, (x, c) in enumerate(((-0.42, "#2c5f8a"), (0, "#3f6f3a"), (0.42, "#4a4f50"))):
        slab(m, PAINT, (x - 0.2, 0.06, -0.24), (x + 0.2, 1.08, 0.24), c, 0.02)
        slab(m, PAINT, (x - 0.11, 0.84, 0.236), (x + 0.11, 0.94, 0.244), "#101213", 0.003)
        slab(m, PAINT, (x - 0.1, 0.6, 0.238), (x + 0.1, 0.75, 0.243), "#e9ebe7", 0.002)
    slab(m, PAINT, (-0.64, 0, -0.25), (0.64, 0.06, 0.25), IRON, 0.006)
    return m


def pingpong():
    m = Mesh()
    slab(m, PAINT, (-1.37, 0.72, -0.7625), (1.37, 0.76, 0.7625), "#2f6f86", 0.008)
    [slab(m, PAINT, (-1.37, 0.7605, z - 0.01), (1.37, 0.762, z + 0.01), "#eef0ec", 0.0003) for z in (-0.752, 0, 0.752)]
    [slab(m, "concrete", (x - 0.12, 0, -0.45), (x + 0.12, 0.72, 0.45), "#a39c90", 0.02) for x in (-0.8, 0.8)]
    slab(m, PAINT, (-0.008, 0.76, -0.85), (0.008, 0.9, 0.85), "#5b6265", 0.002)
    return m


def chess():
    m = Mesh()
    slab(m, WOOD, (-0.4, 0.71, -0.4), (0.4, 0.75, 0.4), ASH, 0.012)
    s = 0.075
    for a in range(8):
        for b in range(8):
            slab(
                m,
                PAINT,
                ((a - 4) * s, 0.7502, (b - 4) * s),
                ((a - 3) * s, 0.7522, (b - 3) * s),
                "#5a3d28" if (a + b) % 2 else "#e7d9b8",
                0.0003,
            )
    lathe(m, WOOD, [(0.24, 0), (0.24, 0.04), (0.09, 0.08), (0.075, 0.6), (0.16, 0.71)], CEDAR, 18)
    for q in (-1, 1):
        lathe(
            m,
            WOOD,
            [
                (0.13, 0),
                (0.13, 0.03),
                (0.075, 0.06),
                (0.07, 0.36),
                (0.18, 0.41),
                (0.185, 0.44),
                (0.17, 0.455),
                (0.0005, 0.46),
            ],
            CEDAR,
            18,
            (0, 0, q * 0.78),
        )
    return m


def bleacher():
    m = Mesh()
    for k in range(3):
        slab(m, WOOD, (-1.8, 0.38 + k * 0.36, -0.2 - k * 0.62), (1.8, 0.43 + k * 0.36, 0.1 - k * 0.62), ASH, 0.01)
        slab(
            m, WOOD, (-1.8, 0.08 + k * 0.36, 0.12 - k * 0.62), (1.8, 0.12 + k * 0.36, 0.36 - k * 0.62), CEDAR, 0.01
        ) if k else None
    for x in (-1.5, 0, 1.5):
        bars(
            m,
            WOOD,
            [(x, 0.02, 0.2), (x, 0.02, -1.5), (x, 0.02, -0.7)],
            [(x, 1.12, -1.5), (x, 1.12, -1.5), (x, 0.72, -0.75)],
            0.07,
            0.07,
            CEDAR,
            0.008,
            (1, 0, 0),
        )
    return m


def lamp_cobra():
    m = Mesh()
    G = "#8b9193"
    lathe(m, PAINT, [(0.17, 0), (0.17, 0.03), (0.1, 0.06), (0.085, 0.3), (0.05, 8.2), (0.0005, 8.22)], G, 14)
    tube(m, PAINT, bent([(0, 7.9, 0), (0, 8.35, 0.35), (0, 8.55, 1.2), (0, 8.6, 2.0)], 8), 0.034, G, 10)
    slab(m, PAINT, (-0.12, 8.54, 1.95), (0.12, 8.66, 2.55), G, 0.04)
    slab(m, GLOW, (-0.09, 8.525, 2.02), (0.09, 8.542, 2.48), "#fff0d2", 0.004)
    return m


def lamp_wood():
    m = Mesh()
    np.random.default_rng(3)
    lathe(m, WOOD, [(0.13, 0), (0.12, 3), (0.1, 8.6), (0.0005, 8.62)], "#6f5c48", 14)
    tube(m, PAINT, bent([(0, 7.3, 0.1), (0, 7.7, 0.6), (0, 7.85, 1.7)], 6), 0.026, "#8b9193", 10)
    slab(m, PAINT, (-0.11, 7.79, 1.65), (0.11, 7.9, 2.2), "#8b9193", 0.035)
    slab(m, GLOW, (-0.08, 7.776, 1.72), (0.08, 7.792, 2.13), "#fff0d2", 0.004)
    return m


def lamp_town():
    m = Mesh()
    C = "#24312c"
    lathe(
        m,
        PAINT,
        [
            (0.2, 0),
            (0.2, 0.05),
            (0.16, 0.09),
            (0.14, 0.5),
            (0.1, 0.56),
            (0.075, 0.7),
            (0.06, 3.35),
            (0.08, 3.38),
            (0.08, 3.44),
            (0.05, 3.48),
        ],
        C,
        18,
    )
    lathe(m, PAINT, [(0.05, 3.48), (0.12, 3.52), (0.13, 3.55), (0.12, 3.56)], C, 18)
    lathe(m, GLOW, [(0.115, 3.555), (0.15, 3.7), (0.155, 3.86), (0.0005, 3.87)], "#ffeccb", 18)
    lathe(
        m,
        PAINT,
        [(0.17, 3.86), (0.22, 3.88), (0.2, 3.93), (0.09, 4.02), (0.03, 4.05), (0.03, 4.09), (0.0005, 4.12)],
        C,
        18,
    )
    return m


def lamp_globes():
    m = Mesh()
    C = "#2a3530"
    lathe(
        m,
        PAINT,
        [
            (0.24, 0),
            (0.24, 0.06),
            (0.18, 0.1),
            (0.16, 0.62),
            (0.12, 0.7),
            (0.085, 0.85),
            (0.065, 3.9),
            (0.09, 3.95),
            (0.09, 4.05),
            (0.05, 4.1),
            (0.045, 4.75),
        ],
        C,
        18,
    )
    lathe(m, PAINT, [(0.05, 4.72), (0.11, 4.76), (0.11, 4.8), (0.0005, 4.81)], C, 16)
    lathe(m, GLOW, [(0.08, 4.8), (0.17, 4.88), (0.215, 5.03), (0.17, 5.18), (0.0005, 5.245)], "#ffeccb", 20)
    for a in np.arange(4) * np.pi / 2:
        d = np.array([np.cos(a), 0, np.sin(a)])
        tube(
            m,
            PAINT,
            bent([d * 0.05 + [0, 3.98, 0], d * 0.32 + [0, 3.9, 0], d * 0.56 + [0, 4.02, 0], d * 0.6 + [0, 4.22, 0]], 6),
            0.022,
            C,
            8,
        )
        lathe(m, PAINT, [(0.03, 4.18), (0.1, 4.24), (0.1, 4.27), (0.0005, 4.28)], C, 14, tuple(d * 0.6))
        lathe(
            m,
            GLOW,
            [(0.07, 4.27), (0.15, 4.34), (0.185, 4.47), (0.15, 4.6), (0.0005, 4.655)],
            "#ffeccb",
            18,
            tuple(d * 0.6),
        )
    return m


def fountain_bowl():
    m = Mesh()
    S = "#a89c88"
    lathe(
        m,
        "concrete",
        [
            (2.05, 0),
            (2.05, 0.08),
            (1.96, 0.12),
            (1.94, 0.4),
            (2.02, 0.44),
            (2.02, 0.52),
            (1.72, 0.52),
            (1.7, 0.46),
            (1.7, 0.1),
            (0.0005, 0.1),
        ],
        S,
        56,
    )
    lathe(
        m,
        "concrete",
        [
            (0.3, 0.1),
            (0.26, 0.3),
            (0.17, 0.5),
            (0.15, 0.95),
            (0.3, 1.06),
            (0.72, 1.18),
            (0.76, 1.25),
            (0.7, 1.26),
            (0.3, 1.15),
            (0.0005, 1.13),
        ],
        S,
        32,
    )
    return m


def fountain_water():
    m = Mesh()
    lathe(m, GLASS, [(1.71, 0.36), (0.9, 0.367), (0.0005, 0.37)], "#5f8d92", 48)
    lathe(m, GLASS, [(0.71, 1.225), (0.3, 1.24), (0.0005, 1.25)], "#7fa9ac", 28)
    for k in range(18):
        a = k * np.pi / 9
        d = np.array([np.cos(a), 0, np.sin(a)])
        t = np.linspace(0, 1, 9)[:, None]
        tube(
            m,
            GLASS,
            d * (0.74 + 0.42 * t) + np.array([0, 1, 0]) * (1.23 - 0.86 * t**2),
            0.012,
            "#dcebec",
            5,
            caps=False,
        )
    tube(m, GLASS, [(0, 1.2, 0), (0, 1.75, 0)], 0.02, "#e6f1f1", 7)
    return m


def pieces():
    return {
        f.__name__: f
        for f in (
            board,
            guidepost,
            sign_post,
            street_blade,
            flagpole,
            flag,
            drinking,
            art_loop,
            art_stones,
            art_sail,
            art_figure,
            art_bust,
            plaque,
            swing,
            slide,
            climber,
            springer,
            sandbox,
            charger,
            repair,
            bookcase,
            recycling,
            pingpong,
            chess,
            bleacher,
            lamp_cobra,
            lamp_wood,
            lamp_town,
            lamp_globes,
            fountain_bowl,
            fountain_water,
        )
    }
