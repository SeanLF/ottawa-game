from importlib import import_module

import numpy as np
import shapely
from mesh import Mesh
from solids import about, bars, bent, blocks, ground_light, lathe, paint, put, sawn, skin, slab, tube, unit, varied

from made import CLOTH, GLASS, GLOW, LEAF, PAINT, STEEL, TINT, WOOD

BLACK, IRON, ASH, CEDAR, DARKWOOD = "#1c1f20", "#2c3133", "#c39a63", "#b07a4a", "#8a5f3a"
FLAT = about([1, 0, 0], np.pi / 2)
SIDE = about([0, 1, 0], np.pi / 2)


def slats(m, wide, rows, colour, slot=WOOD, size=(0.075, 0.034), seed=5, tilt=None):
    dice = np.random.default_rng(seed)
    tones = varied(dice, colour, len(rows), 0.07)
    for (y, z, a), t in zip(rows, tones):
        blocks(m, slot, (wide, size[1], size[0]), [(0, y, z)], t, 0.007, [about([1, 0, 0], a)])


def bolts(m, at, turn=None, r=0.009):
    for p in at:
        lathe(m, STEEL, [(r, 0), (r * 0.9, 0.004), (0.0005, 0.006)], "#8b9092", 8, p, turn)


def bench_end(m, x, arm=True, back=True):
    leg = [(0.25, 0.0), (0.235, 0.2), (0.215, 0.405), (0.0, 0.415), (-0.2, 0.4)] + (
        [(-0.27, 0.62), (-0.325, 0.86)] if back else [(-0.215, 0.2), (-0.25, 0.0)]
    )
    tube(m, PAINT, bent([(x, y, z) for z, y in leg], 6), 0.021, BLACK, 10, flat=0.6)
    if back:
        tube(m, PAINT, bent([(x, 0.4, -0.2), (x, 0.22, -0.225), (x, 0, -0.3)], 6), 0.021, BLACK, 10, flat=0.6)
    if arm and back:
        tube(
            m,
            PAINT,
            bent([(x, 0.4, 0.2), (x, 0.56, 0.245), (x, 0.645, 0.2), (x, 0.65, 0.0), (x, 0.64, -0.275)], 7),
            0.016,
            BLACK,
            10,
        )
    for z in (0.25, -0.3) if back else (0.25, -0.25):
        slab(m, PAINT, (x - 0.045, 0, z - 0.045), (x + 0.045, 0.014, z + 0.045), BLACK, 0.004)


def bench_back():
    m = Mesh()
    [bench_end(m, x) for x in (-0.78, 0.78)]
    bench_end(m, 0, False)
    slats(m, 1.8, [(0.437, z, 0.02) for z in (0.19, 0.103, 0.016, -0.071, -0.158)], ASH)
    slats(
        m,
        1.8,
        [(y, z, -1.30) for y, z in ((0.55, -0.232), (0.655, -0.262), (0.76, -0.291), (0.858, -0.319))],
        ASH,
        seed=6,
    )
    bolts(m, [(x, 0.455, z) for x in (-0.78, 0.78) for z in (0.19, 0.103, 0.016, -0.071, -0.158)])
    return ground_light(m, 0.75, 0.12)


def bench_flat():
    m = Mesh()
    [bench_end(m, x, False, False) for x in (-0.7, 0.7)]
    slats(m, 1.8, [(0.437, z, 0) for z in (0.2, 0.1, 0, -0.1, -0.2)], ASH, seed=8)
    bolts(m, [(x, 0.455, z) for x in (-0.7, 0.7) for z in (0.2, 0.1, 0, -0.1, -0.2)])
    return ground_light(m, 0.75, 0.12)


def bench_block():
    m = Mesh()
    for x in (-0.68, 0.68):
        slab(m, "concrete", (x - 0.13, 0, -0.25), (x + 0.13, 0.4, 0.25), "#b9b1a2", 0.025)
    slats(m, 1.9, [(0.428, z, 0) for z in (0.2, 0.1, 0, -0.1, -0.2)], CEDAR, size=(0.085, 0.055), seed=9)
    slats(m, 1.9, [(y, z, -1.32) for y, z in ((0.6, -0.27), (0.72, -0.3))], CEDAR, size=(0.1, 0.045), seed=10)
    for x in (-0.68, 0.68):
        tube(m, PAINT, [(x, 0.38, -0.235), (x, 0.8, -0.345)], 0.02, BLACK, 10, flat=0.6)
    return ground_light(m, 0.75, 0.12)


def ring_post():
    m = Mesh()
    tube(m, PAINT, [(0, 0, 0), (0, 0.93, 0)], 0.037, BLACK, 16)
    lathe(m, PAINT, [(0.037, 0.92), (0.041, 0.93), (0.036, 0.955), (0.0005, 0.965)], BLACK, 16)
    lathe(m, PAINT, [(0.09, 0), (0.09, 0.012), (0.045, 0.022), (0.042, 0.06), (0.037, 0.065)], BLACK, 18)
    a = np.linspace(0, 2 * np.pi, 33)[:-1]
    tube(
        m,
        PAINT,
        np.stack([np.cos(a) * 0.15 * 0 + np.zeros(32), 0.66 + np.sin(a) * 0.15, np.cos(a) * 0.15], 1) + [0, 0, 0],
        0.017,
        BLACK,
        10,
        closed=True,
    )
    return m


def hoop_plain():
    m = Mesh()
    tube(
        m,
        PAINT,
        bent(
            [
                (0, 0, -0.36),
                (0, 0.45, -0.36),
                (0, 0.72, -0.32),
                (0, 0.82, -0.18),
                (0, 0.83, 0),
                (0, 0.82, 0.18),
                (0, 0.72, 0.32),
                (0, 0.45, 0.36),
                (0, 0, 0.36),
            ],
            6,
        ),
        0.024,
        IRON,
        12,
    )
    for z in (-0.36, 0.36):
        lathe(m, PAINT, [(0.07, 0), (0.07, 0.01), (0.03, 0.016), (0.026, 0.03)], IRON, 14, (0, 0, z))
    return m


def rack_comb():
    m = Mesh()
    xs = np.linspace(-0.9, 0.9, 10)
    for y, z in ((0.05, -0.02), (0.74, 0)):
        tube(m, PAINT, [(-1.0, y, z), (1.0, y, z)], 0.02, IRON, 10)
    for x in xs:
        tube(m, PAINT, [(x, 0.05, -0.02), (x, 0.74, 0)], 0.0095, IRON, 7, caps=False)
    for x in (-1.0, 1.0):
        tube(m, PAINT, bent([(x, 0, 0.3), (x, 0.05, 0.0), (x, 0.74, 0)], 5), 0.022, IRON, 10)
        tube(m, PAINT, [(x, 0.03, -0.3), (x, 0.05, 0)], 0.018, IRON, 8)
    return m


def bollard_town():
    m = Mesh()
    lathe(
        m,
        PAINT,
        [
            (0.105, 0),
            (0.105, 0.05),
            (0.09, 0.075),
            (0.074, 0.1),
            (0.068, 0.12),
            (0.062, 0.74),
            (0.07, 0.75),
            (0.074, 0.775),
            (0.066, 0.795),
            (0.06, 0.81),
            (0.07, 0.84),
            (0.066, 0.885),
            (0.045, 0.92),
            (0.0005, 0.93),
        ],
        BLACK,
        24,
    )
    return m


def hydrant():
    m = Mesh()
    Y, _C = "#e8b21c", "#d9d6cc"
    lathe(
        m,
        PAINT,
        [
            (0.15, 0),
            (0.15, 0.035),
            (0.105, 0.045),
            (0.1, 0.06),
            (0.098, 0.42),
            (0.13, 0.43),
            (0.13, 0.465),
            (0.104, 0.475),
            (0.102, 0.62),
            (0.125, 0.63),
            (0.125, 0.66),
            (0.11, 0.67),
            (0.095, 0.725),
            (0.055, 0.765),
            (0.03, 0.775),
        ],
        Y,
        24,
    )
    lathe(m, PAINT, [(0.026, 0.77), (0.026, 0.815), (0.0005, 0.82)], Y, 5)
    for a in (0, np.pi):
        lathe(
            m,
            PAINT,
            [
                (0.052, 0.07),
                (0.052, 0.12),
                (0.06, 0.125),
                (0.06, 0.165),
                (0.022, 0.172),
                (0.02, 0.195),
                (0.0005, 0.197),
            ],
            Y,
            16,
            (0, 0.54, 0),
            about([0, 1, 0], a) @ about([0, 0, 1], -np.pi / 2),
        )
    lathe(
        m,
        PAINT,
        [(0.07, 0.07), (0.07, 0.13), (0.082, 0.135), (0.082, 0.18), (0.024, 0.188), (0.022, 0.212), (0.0005, 0.214)],
        Y,
        18,
        (0, 0.53, 0),
        FLAT,
    )
    for a in np.arange(8) * np.pi / 4:
        lathe(
            m,
            STEEL,
            [(0.012, 0.465), (0.012, 0.48), (0.0005, 0.484)],
            "#777a78",
            6,
            (np.cos(a) * 0.117, 0, np.sin(a) * 0.117),
        )
    return ground_light(m, 0.7, 0.15)


def post_box():
    m = Mesh()
    R = "#c0201f"
    body = (
        shapely.Polygon([(-0.25, 0.16), (0.25, 0.16), (0.25, 1.02), (0.13, 1.2), (-0.25, 1.2)])
        .buffer(-0.02)
        .buffer(0.02, 5)
    )
    sawn(m, PAINT, body, 0.5, R, (0, 0, 0), about([0, 1, 0], -np.pi / 2), 0.008)
    for x in (-0.2, 0.2):
        for z in (-0.2, 0.2):
            slab(m, PAINT, (x - 0.025, 0, z - 0.025), (x + 0.025, 0.18, z + 0.025), "#3a3d3f", 0.004)
    about([1, 0, 0], 0.588)
    slab(m, PAINT, (-0.2, 1.052, 0.158), (0.2, 1.083, 0.262), "#8e1614", 0.006)
    blocks(m, PAINT, (0.34, 0.012, 0.11), [(0, 1.118, 0.197)], "#d8d8d4", 0.004, [about([1, 0, 0], 0.983)])
    slab(m, PAINT, (-0.16, 0.42, 0.249), (0.16, 0.78, 0.258), "#f1f0ea", 0.004)
    slab(m, PAINT, (-0.125, 0.68, 0.2575), (0.125, 0.7, 0.2605), R, 0.001)
    [slab(m, PAINT, (-0.125, y, 0.2575), (0.125, y + 0.012, 0.2595), "#5a5e60", 0.001) for y in (0.5, 0.55, 0.6)]
    return m


def news_box():
    m = Mesh()
    slab(m, TINT, (-0.23, 0.2, -0.2), (0.23, 0.98, 0.2), "#ffffff", 0.02)
    slab(m, PAINT, (-0.17, 0.55, 0.196), (0.17, 0.9, 0.206), "#1b1e20", 0.004)
    slab(m, GLASS, (-0.15, 0.57, 0.203), (0.15, 0.88, 0.209), "#3a4850", 0.002)
    tube(
        m,
        STEEL,
        bent([(-0.1, 0.94, 0.2), (-0.1, 0.94, 0.235), (0.1, 0.94, 0.235), (0.1, 0.94, 0.2)], 4),
        0.008,
        "#b0b4b5",
        8,
    )
    for x in (-0.19, 0.19):
        for z in (-0.16, 0.16):
            slab(m, PAINT, (x - 0.018, 0, z - 0.018), (x + 0.018, 0.21, z + 0.018), "#33373a", 0.003)
    return m


def stop_flag():
    m = Mesh()
    tube(m, PAINT, [(0, 0, 0), (0, 2.75, 0)], 0.031, "#5b6265", 14)
    lathe(m, PAINT, [(0.09, 0), (0.09, 0.012), (0.04, 0.02), (0.034, 0.05)], "#5b6265", 16)
    plate = shapely.box(0.03, 2.02, 0.5, 2.72).buffer(-0.03).buffer(0.03, 5)
    sawn(m, TINT, plate, 0.014, "#ffffff")
    W = "#f6f6f2"
    for s in (1, -1):
        z = s * 0.0085
        b = lambda lo, hi, c=W: slab(
            m, PAINT, (lo[0], lo[1], min(z, z + s * 0.002)), (hi[0], hi[1], max(z, z + s * 0.002)), c, 0.0006
        )
        b((0.115, 2.4), (0.415, 2.62))
        b((0.135, 2.5), (0.255, 2.585), "#33393c")
        b((0.275, 2.5), (0.395, 2.585), "#33393c")
        [
            lathe(
                m,
                PAINT,
                [(0.03, 0), (0.03, 0.004), (0.0005, 0.0045)],
                "#33393c",
                16,
                (x, 2.4, z),
                about([1, 0, 0], s * np.pi / 2),
            )
            for x in (0.18, 0.35)
        ]
        b((0.1, 2.12), (0.43, 2.27))
    slab(m, PAINT, (-0.05, 1.25, 0.03), (0.05, 1.6, 0.045), "#f0f0ea", 0.004)
    return m


def shelter_town():
    m = Mesh()
    F = "#2b3134"
    X = (-1.8, -0.6, 0.6, 1.8)
    for x in X:
        slab(m, PAINT, (x - 0.03, 0, -0.68), (x + 0.03, 2.35, -0.62), F, 0.006)
    for x in (-1.8, 1.8):
        slab(m, PAINT, (x - 0.03, 0, 0.1), (x + 0.03, 2.35, 0.16), F, 0.006)
        slab(m, GLASS, (x - 0.006, 0.2, -0.6), (x + 0.006, 2.1, 0.09), "#aebfc2", 0.001)
        slab(m, PAINT, (x - 0.02, 2.1, -0.65), (x + 0.02, 2.15, 0.13), F, 0.003)
        slab(m, PAINT, (x - 0.02, 0.14, -0.65), (x + 0.02, 0.2, 0.13), F, 0.003)
    for a, b in zip(X, X[1:]):
        slab(m, GLASS, (a + 0.04, 0.2, -0.656), (b - 0.04, 2.1, -0.644), "#aebfc2", 0.001)
    slab(m, PAINT, (-1.8, 2.1, -0.67), (1.8, 2.15, -0.63), F, 0.003)
    slab(m, PAINT, (-1.8, 0.14, -0.67), (1.8, 0.2, -0.63), F, 0.003)
    slab(m, PAINT, (-1.98, 2.35, -0.8), (1.98, 2.43, 0.62), F, 0.02)
    slab(m, PAINT, (-1.9, 2.335, -0.72), (1.9, 2.352, 0.54), "#e9e7df", 0.004)
    slab(m, GLOW, (-1.3, 2.322, -0.12), (1.3, 2.336, -0.04), "#fff3dc", 0.002)
    s = Mesh()
    slats(s, 1.7, [(0.45, z, 0) for z in (0.13, 0.04, -0.05, -0.14)], ASH, seed=12)
    put(m, s, (-0.75, 0, -0.42))
    [slab(m, PAINT, (x - 0.02, 0, -0.58), (x + 0.02, 0.43, -0.28), F, 0.004) for x in (-1.45, -0.05)]
    slab(m, PAINT, (0.85, 0.75, -0.64), (1.55, 1.85, -0.61), "#e9e7df", 0.004)
    slab(m, PAINT, (0.9, 1.1, -0.612), (1.5, 1.8, -0.606), "#b9cdbf", 0.002)
    [slab(m, PAINT, (0.95, y, -0.607), (1.45, y + 0.02, -0.603), "#6a7478", 0.001) for y in (0.82, 0.88, 0.94, 1.0)]
    return m


def meter():
    m = Mesh()
    G = "#2f4a40"
    slab(m, PAINT, (-0.16, 0, -0.13), (0.16, 1.32, 0.13), G, 0.02)
    slab(m, PAINT, (-0.19, 1.3, -0.16), (0.19, 1.66, 0.16), G, 0.03)
    slab(m, GLASS, (-0.09, 1.5, 0.158), (0.09, 1.6, 0.165), "#8fa39a", 0.002)
    slab(m, PAINT, (-0.12, 1.36, 0.158), (0.12, 1.47, 0.164), "#c9ccc8", 0.003)
    [slab(m, PAINT, (x, 1.38, 0.163), (x + 0.03, 1.405, 0.17), "#30363a", 0.002) for x in (-0.09, -0.045, 0, 0.045)]
    slab(m, PAINT, (-0.08, 0.95, 0.128), (0.08, 1.03, 0.136), "#15181a", 0.003)
    slab(m, PAINT, (-0.11, 1.1, 0.128), (0.11, 1.25, 0.133), "#2e6fb3", 0.003)
    tube(m, PAINT, [(0, 1.64, 0), (0, 1.84, 0)], 0.02, "#3a3f41", 8)
    blocks(m, GLASS, (0.34, 0.016, 0.24), [(0, 1.87, 0)], "#1b2733", 0.004, [about([1, 0, 0], 0.5)])
    return m


def picnic(mat=WOOD, colour=CEDAR):
    m = Mesh()
    dice = np.random.default_rng(3)
    t = varied(dice, colour, 12, 0.08)
    for k, z in enumerate((-0.3, -0.15, 0, 0.15, 0.3)):
        blocks(m, mat, (1.85, 0.038, 0.14), [(0, 0.745, z)], t[k], 0.006)
    for s in (-1, 1):
        for k, z in enumerate((0.62, 0.76)):
            blocks(m, mat, (1.85, 0.038, 0.13), [(0, 0.44, s * z)], t[5 + k + (s > 0) * 2], 0.006)
        x = s * 0.62
        for q in (-1, 1):
            bars(m, mat, [(x, 0.72, q * 0.2)], [(x, 0.0, q * 0.66)], 0.09, 0.038, t[9], 0.004, (1, 0, 0))
        blocks(m, mat, (0.04, 0.09, 0.68), [(x + 0.04 * s, 0.68, 0)], t[10], 0.004)
        blocks(m, mat, (0.04, 0.09, 1.66), [(x + 0.04 * s, 0.375, 0)], t[11], 0.004)
        bolts(m, [(x + 0.062 * s, 0.68, z) for z in (-0.2, 0.2)], about([0, 0, 1], -s * np.pi / 2))
    bars(m, mat, [(-0.58, 0.38, 0), (0.58, 0.38, 0)], [(-0.12, 0.71, 0), (0.12, 0.71, 0)], 0.08, 0.036, t[9], 0.004)
    return ground_light(m, 0.72, 0.12)


def cafe_table():
    m = Mesh()
    lathe(
        m,
        TINT,
        [(0.0005, 0.722), (0.33, 0.722), (0.342, 0.728), (0.342, 0.742), (0.334, 0.75), (0.0005, 0.75)],
        "#ffffff",
        32,
    )
    tube(m, PAINT, [(0, 0.04, 0), (0, 0.722, 0)], 0.024, BLACK, 12)
    for a in np.arange(4) * np.pi / 2 + 0.78:
        tube(
            m,
            PAINT,
            bent(
                [(0, 0.09, 0), (np.cos(a) * 0.13, 0.07, np.sin(a) * 0.13), (np.cos(a) * 0.27, 0.012, np.sin(a) * 0.27)],
                4,
            ),
            0.014,
            BLACK,
            8,
        )
    return m


def cafe_chair():
    m = Mesh()
    np.random.default_rng(4)
    slats(m, 0.4, [(0.452, z, 0.03) for z in (0.16, 0.085, 0.01, -0.065, -0.14)], "#ffffff", TINT, (0.066, 0.016), 4)
    slats(
        m,
        0.4,
        [(y, z, -1.36) for y, z in ((0.66, -0.215), (0.75, -0.234), (0.838, -0.252))],
        "#ffffff",
        TINT,
        (0.066, 0.014),
        5,
    )
    for s in (-1, 1):
        tube(
            m,
            PAINT,
            bent(
                [(s * 0.195, 0, -0.27), (s * 0.195, 0.24, -0.2), (s * 0.195, 0.45, -0.175), (s * 0.195, 0.87, -0.262)],
                6,
            ),
            0.0105,
            BLACK,
            8,
        )
        tube(
            m,
            PAINT,
            bent(
                [(s * 0.195, 0, 0.225), (s * 0.195, 0.25, 0.2), (s * 0.195, 0.44, 0.185), (s * 0.195, 0.44, -0.17)], 5
            ),
            0.0105,
            BLACK,
            8,
        )
    for y, z in ((0.2, 0.205), (0.2, -0.21)):
        tube(m, PAINT, [(-0.195, y, z), (0.195, y, z)], 0.007, BLACK, 7)
    return m


def parasol():
    m = Mesh()
    old = import_module("street").parasol()
    fix = {"tarp": CLOTH, PAINT: PAINT}
    for slot, parts in old.slots.items():
        [m.put(fix.get(slot, slot), v, t) for v, t in parts]
    return m


def parasol_shut():
    m = Mesh()
    a = np.linspace(0, 2 * np.pi, 49)
    y = np.linspace(1.0, 2.6, 13)
    r = np.interp(y, [1.0, 1.12, 1.4, 2.2, 2.6], [0.075, 0.1, 0.092, 0.06, 0.02])
    skin(
        m,
        CLOTH,
        np.stack(
            [
                np.stack(
                    [
                        np.cos(a) * q * (1 + 0.18 * np.sin(a * 8)),
                        np.full(49, h),
                        np.sin(a) * q * (1 + 0.18 * np.sin(a * 8)),
                    ],
                    1,
                )
                for h, q in zip(y, r)
            ]
        )[:, ::-1],
        "#ffffff",
    )
    tube(m, WOOD, [(0, 0.06, 0), (0, 2.63, 0)], 0.0215, "#9a6b3c", 12)
    lathe(m, CLOTH, [(0.098, 1.38), (0.104, 1.4), (0.098, 1.42)], "#d8d8d8", 20)
    lathe(
        m,
        PAINT,
        [(0.27, 0), (0.275, 0.012), (0.262, 0.036), (0.06, 0.062), (0.036, 0.08), (0.034, 0.36), (0.026, 0.365)],
        BLACK,
        28,
    )
    return m


def planter(kind, wide=0.62, deep=0.3, high=0.5):
    m = Mesh()
    dice = np.random.default_rng(7)
    n = 4
    h = high / n
    t = varied(dice, CEDAR, 16, 0.08)
    for k in range(n):
        for s in (-1, 1):
            blocks(
                m, WOOD, (wide * 2, h - 0.008, 0.03), [(0, 0.05 + h * (k + 0.5), s * deep)], t[k * 4 + (s > 0)], 0.004
            )
            blocks(
                m,
                WOOD,
                (0.03, h - 0.008, deep * 2 - 0.03),
                [(s * (wide - 0.015), 0.05 + h * (k + 0.5), 0)],
                t[k * 4 + 2 + (s > 0)],
                0.004,
            )
    for x in (-wide + 0.05, wide - 0.05):
        for z in (-deep + 0.05, deep - 0.05):
            slab(m, WOOD, (x - 0.03, 0, z - 0.03), (x + 0.03, 0.1, z + 0.03), DARKWOOD, 0.004)
    blocks(
        m,
        WOOD,
        (wide * 2 + 0.05, 0.028, 0.07),
        [(0, high + 0.06, deep - 0.015), (0, high + 0.06, -deep + 0.015)],
        t[3],
        0.005,
    )
    blocks(
        m,
        WOOD,
        (0.07, 0.028, deep * 2 + 0.05),
        [(wide - 0.015, high + 0.06, 0), (-wide + 0.015, high + 0.06, 0)],
        t[6],
        0.005,
    )
    return grown(m, (wide - 0.07, high + 0.03, deep - 0.07), kind)


KINDS = {
    "lime": (("#7fa02e", "#94b53a", "#5f8a2a"), "#efe9dc"),
    "plum": (("#4b6b34", "#5d3a46", "#6f8f3c"), "#c4417c"),
    "rust": (("#55752e", "#6c8a35", "#49652b"), "#d97a22"),
}


def grown(m, size, kind, count=150, blooms=26, tall=0.24):
    dice = np.random.default_rng(len(kind) * 7)
    w, y, d = size
    tones, flower = KINDS[kind]
    slab(m, PAINT, (-w, y - 0.06, -d), (w, y - 0.03, d), "#33271c", 0.004)
    quads = []
    shade = []
    heads = []
    for k in range(count):
        px, pz = dice.uniform(-1, 1, 2)
        a = np.arctan2(pz * d, px * w) + dice.normal(0, 0.7)
        out = np.array([np.cos(a), 0, np.sin(a)])
        edge = max(abs(px), abs(pz))
        foot = np.array([px * w, y - 0.04, pz * d])
        h = tall * (1.15 - 0.55 * edge**2) * dice.uniform(0.55, 1.15)
        reach = dice.uniform(0.05, 0.12) + 0.1 * edge**4
        side = np.cross([0, 1, 0], out) * dice.uniform(0.026, 0.046)
        mid = foot + [0, h * 0.8, 0] + out * reach * 0.45
        tip = foot + [0, h - (0.16 * edge**6), 0] + out * reach * 1.5
        quads.append([foot, mid - side, tip, mid + side])
        shade.append(varied(dice, tones[k % 3], 1, 0.16)[0])
        if k < blooms:
            heads.append((foot + [0, h * 1.08 + 0.03, 0] + out * reach * 0.5, out))
    q = np.array(quads)
    n = np.cross(q[:, 1] - q[:, 0], q[:, 3] - q[:, 0])
    q[n[:, 1] < 0] = q[n[:, 1] < 0][:, ::-1]
    c = np.array(shade)
    dark = np.repeat(paint(LEAF, c)[:, None], 4, 1) * np.array([0.42, 0.85, 1.1, 0.85])[None, :, None]
    t = np.array([[0, 1, 2], [0, 2, 3]])
    up = unit(np.array([0, 1.0, 0]) + 0.35 * unit(np.cross(q[:, 1] - q[:, 0], q[:, 3] - q[:, 0])))
    v = np.zeros((len(q) * 4, 14))
    v[:, :3] = q.reshape(-1, 3)
    v[:, 3:6] = np.repeat(up, 4, 0)
    v[:, 6] = 1
    v[:, 11:] = np.clip(dark, 0, 1).reshape(-1, 3)
    m.put(LEAF, v, (np.arange(len(q))[:, None, None] * 4 + t).reshape(-1, 3))
    for p, out in heads:
        turn = about(unit([out[2] + 1e-6, 0, -out[0]]), 0.5)
        lathe(m, LEAF, [(0.0005, 0.0), (0.03, 0.012), (0.036, 0.02)], varied(dice, flower, 1, 0.1)[0], 6, p, turn)
        lathe(m, LEAF, [(0.009, 0.014), (0.0005, 0.022)], "#e6c04a", 5, p, turn)
    return m


def pieces():
    return {
        "bench_back": bench_back,
        "bench_flat": bench_flat,
        "bench_block": bench_block,
        "ring_post": ring_post,
        "hoop_plain": hoop_plain,
        "rack_comb": rack_comb,
        "bollard_town": bollard_town,
        "hydrant": hydrant,
        "post_box": post_box,
        "news_box": news_box,
        "stop_flag": stop_flag,
        "shelter_town": shelter_town,
        "meter": meter,
        "picnic": picnic,
        "cafe_table": cafe_table,
        "cafe_chair": cafe_chair,
        "parasol": parasol,
        "parasol_shut": parasol_shut,
        "bin_slats": lambda: import_module("street").bin_(),
        "planter_lime": lambda: planter("lime"),
        "planter_plum": lambda: planter("plum", 0.95, 0.26),
        "planter_rust": lambda: planter("rust", 0.42, 0.42, 0.46),
    }
