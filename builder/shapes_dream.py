from importlib import import_module

import numpy as np
import shapely
from mesh import Mesh
from solids import about, bars, bent, blocks, ground_light, lathe, paint, sawn, skin, slab, tube, varied

from made import CLOTH, GLASS, GLOW, PAINT, TINT, WOOD
from shapes_today import ASH, CEDAR, DARKWOOD


def game(module, name, **swap):
    def make():
        m = Mesh()
        for slot, parts in import_module(module).pieces()[name]().slots.items():
            [m.put(swap.get(slot, slot), v, t) for v, t in parts]
        return m

    return make


def plank(m, wide, rows, colour, seed, size=(0.12, 0.036), slot=WOOD):
    dice = np.random.default_rng(seed)
    [
        blocks(
            m,
            slot,
            (wide, size[1], size[0]),
            [(0, y, z)],
            varied(dice, colour, 1, 0.08)[0],
            0.008,
            [about([1, 0, 0], a)],
        )
        for y, z, a in rows
    ]


def bench_high():
    m = Mesh()
    plank(m, 1.9, [(0.44, z, 0.03) for z in (0.2, 0.075, -0.05, -0.175)], ASH, 21)
    plank(m, 1.9, [(0.44 + 0.13 * k + 0.14, -0.27 - 0.035 * k, -1.31) for k in range(5)], ASH, 22, (0.115, 0.028))
    for x in (-0.82, 0, 0.82):
        bars(m, WOOD, [(x, 0.0, 0.2)], [(x, 0.42, 0.17)], 0.07, 0.055, CEDAR, 0.01, (1, 0, 0))
        bars(m, WOOD, [(x, 0, -0.3)], [(x, 1.16, -0.45)], 0.07, 0.05, CEDAR, 0.01, (1, 0, 0))
        blocks(m, WOOD, (0.055, 0.08, 0.5), [(x, 0.385, -0.05)], CEDAR, 0.008)
    for x in (-0.9, 0.9):
        blocks(m, WOOD, (0.09, 0.035, 0.56), [(x, 0.66, -0.06)], ASH, 0.012)
        bars(m, WOOD, [(x, 0.42, 0.17)], [(x, 0.65, 0.17)], 0.05, 0.05, CEDAR, 0.008, (1, 0, 0))
    return ground_light(m, 0.72, 0.12)


def bench_curve():
    m = Mesh()
    R = 1.95
    b = np.linspace(-0.6, 0.6, 25)
    dice = np.random.default_rng(41)
    arc = lambda r, y: np.stack([np.sin(b) * r, np.full(25, y), R - 0.15 - np.cos(b) * r], 1)
    for r in (R - 0.36, R - 0.24, R - 0.12, R):
        c = varied(dice, CEDAR, 1, 0.1)[0]
        p = arc(r, 0.44)
        o = np.stack([np.sin(b), 0 * b, -np.cos(b)], 1)
        up = np.array([0, 1.0, 0])
        ring = [
            p + o * x + up * y
            for x, y in (
                (-0.05, 0.016),
                (-0.046, 0.02),
                (0.046, 0.02),
                (0.05, 0.016),
                (0.05, -0.016),
                (0.046, -0.02),
                (-0.046, -0.02),
                (-0.05, -0.016),
                (-0.05, 0.016),
            )
        ]
        skin(m, WOOD, np.stack(ring), c)
        for e in (0, -1):
            sawn(m, WOOD, shapely.box(-0.05, -0.02, 0.05, 0.02), 0.004, c, tuple(p[e]), about([0, 1, 0], -b[e]), 0.0005)
    for y, h in ((0.62, 0.1), (0.76, 0.1), (0.9, 0.1)):
        c = varied(dice, CEDAR, 1, 0.1)[0]
        r = R - 0.4 - (y - 0.44) * 0.16
        p = arc(r, y)
        o = np.stack([np.sin(b), 0 * b, -np.cos(b)], 1)
        up = np.array([0, 1.0, 0])
        skin(
            m,
            WOOD,
            np.stack(
                [
                    p + o * x + up * q
                    for x, q in ((-0.014, h / 2), (0.014, h / 2), (0.014, -h / 2), (-0.014, -h / 2), (-0.014, h / 2))
                ]
            ),
            c,
        )
    for a in (-0.52, 0, 0.52):
        d = np.array([np.sin(a), 0, -np.cos(a)])
        at = np.array([0, 0, R - 0.15])
        bars(
            m,
            WOOD,
            [tuple(at + d * (R - 0.02))],
            [tuple(at + d * (R - 0.02) + [0, 0.42, 0])],
            0.07,
            0.07,
            DARKWOOD,
            0.01,
        )
        bars(
            m,
            WOOD,
            [tuple(at + d * (R - 0.42))],
            [tuple(at + d * (R - 0.5) + [0, 0.97, 0])],
            0.06,
            0.06,
            DARKWOOD,
            0.01,
        )
        bars(
            m,
            WOOD,
            [tuple(at + d * (R - 0.42) + [0, 0.39, 0])],
            [tuple(at + d * (R + 0.03) + [0, 0.39, 0])],
            0.07,
            0.05,
            DARKWOOD,
            0.008,
        )
    return ground_light(m, 0.72, 0.12)


def table_shared():
    m = Mesh()
    L = 3.6
    plank(m, L, [(0.745, z, 0) for z in (-0.36, -0.215, -0.07, 0.075, 0.22, 0.365)], ASH, 31, (0.14, 0.04))
    for x in (-1.35, 0, 1.35):
        bars(
            m,
            WOOD,
            [(x, 0, -0.36), (x, 0, 0.36)],
            [(x, 0.72, -0.16), (x, 0.72, 0.16)],
            0.09,
            0.07,
            CEDAR,
            0.012,
            (1, 0, 0),
        )
        blocks(m, WOOD, (0.07, 0.08, 0.74), [(x, 0.685, 0)], CEDAR, 0.01)
    blocks(m, WOOD, (2.7, 0.07, 0.05), [(0, 0.32, 0)], CEDAR, 0.008)
    for s in (-1, 1):
        plank(m, L, [(0.45, s * (0.73 + z), 0) for z in (-0.07, 0.07)], ASH, 33 + s, (0.135, 0.038))
        for x in (-1.4, 0, 1.4):
            bars(
                m,
                WOOD,
                [(x, 0, s * 0.73 - 0.13), (x, 0, s * 0.73 + 0.13)],
                [(x, 0.43, s * 0.73 - 0.08), (x, 0.43, s * 0.73 + 0.08)],
                0.065,
                0.05,
                CEDAR,
                0.008,
                (1, 0, 0),
            )
    return ground_light(m, 0.72, 0.12)


def cups():
    m = Mesh()
    dice = np.random.default_rng(6)
    for k in range(9):
        x, z = (k - 4) * 0.4 + dice.normal(0, 0.05), (-1) ** k * 0.22 + dice.normal(0, 0.03)
        c = ("#d9cdb4", "#7d98a8", "#b7643f")[k % 3]
        lathe(
            m,
            PAINT,
            [(0.028, 0), (0.038, 0.01), (0.041, 0.085), (0.036, 0.085), (0.033, 0.015), (0.0005, 0.013)],
            c,
            12,
            (x, 0.765, z),
        )
        lathe(
            m,
            PAINT,
            [(0.06, 0.0), (0.115, 0.012), (0.12, 0.02), (0.0005, 0.01)],
            "#e9e2d0",
            16,
            (x + 0.15, 0.765, z * 0.75),
        )
    lathe(
        m,
        PAINT,
        [(0.05, 0), (0.085, 0.05), (0.08, 0.15), (0.045, 0.2), (0.05, 0.24), (0.0005, 0.2)],
        "#5f7f6d",
        16,
        (0.1, 0.765, 0),
    )
    return m


def hammock():
    m = Mesh()
    U, V = np.meshgrid(np.linspace(-1, 1, 33), np.linspace(-1, 1, 9), indexing="ij")
    w = 0.62 * (1 - np.abs(U) ** 3.2) + 0.03
    X = U * 1.25
    Y = 1.25 - 0.72 * (1 - U**2) ** 0.9 + 0.17 * V**2 * (1 - U**4)
    Z = V * w * 0.62
    P = np.stack([X, Y, Z], -1)
    stripe = np.where((np.arange(9) % 2)[None, :, None] == 0, paint(CLOTH, "#ffffff"), paint(CLOTH, "#d9cdb8"))
    skin(m, CLOTH, P, np.broadcast_to(stripe, (33, 9, 3)))
    skin(m, CLOTH, (P - [0, 0.006, 0])[:, ::-1], "#cfc6b4")
    for s in (-1, 1):
        for v in np.linspace(-1, 1, 6):
            tube(
                m,
                PAINT,
                [(s * 1.25, 1.25 + 0.17 * v * v * 0, v * 0.02), (s * 1.85, 1.55, 0)],
                0.005,
                "#cbb98f",
                5,
                caps=False,
            )
        tube(m, PAINT, [(s * 1.83, 1.54, 0), (s * 2.3, 1.64, 0)], 0.011, "#cbb98f", 7)
        bars(m, WOOD, [(s * 2.05, -0.05, 0)], [(s * 2.32, 1.78, 0)], 0.12, 0.12, CEDAR, 0.02, (1, 0, 0))
        bars(m, WOOD, [(s * 2.95, -0.02, 0)], [(s * 2.2, 1.3, 0)], 0.08, 0.08, CEDAR, 0.012, (1, 0, 0))
    return m


def tap():
    m = Mesh()
    slab(m, WOOD, (-0.09, 0, -0.08), (0.09, 1.02, 0.08), CEDAR, 0.015)
    blocks(m, WOOD, (0.26, 0.035, 0.24), [(0, 1.035, 0)], DARKWOOD, 0.008)
    tube(m, PAINT, bent([(0, 0.84, 0.07), (0, 0.84, 0.2), (0, 0.76, 0.23)], 5), 0.014, "#b58a4a", 9)
    lathe(m, PAINT, [(0.03, 0), (0.03, 0.01), (0.0005, 0.012)], "#b58a4a", 12, (0, 0.9, 0.1))
    lathe(
        m,
        "concrete",
        [(0.2, 0), (0.26, 0.06), (0.3, 0.3), (0.27, 0.31), (0.23, 0.12), (0.0005, 0.1)],
        "#9d8f7a",
        24,
        (0, 0, 0.36),
    )
    lathe(m, GLASS, [(0.27, 0.27), (0.0005, 0.272)], "#6f9a9c", 24, (0, 0, 0.36))
    return m


def lamp_low():
    m = Mesh()
    lathe(m, WOOD, [(0.085, 0), (0.075, 0.05), (0.06, 2.7), (0.0005, 2.72)], CEDAR, 14)
    tube(m, WOOD, bent([(0, 2.35, 0.03), (0, 2.85, 0.12), (0, 3.02, 0.42), (0, 2.93, 0.68)], 9), 0.026, ASH, 10)
    lathe(
        m,
        PAINT,
        [
            (0.03, 0),
            (0.05, -0.03),
            (0.12, -0.08),
            (0.21, -0.17),
            (0.22, -0.185),
            (0.2, -0.18),
            (0.1, -0.09),
            (0.0005, -0.06),
        ],
        "#7f3b26",
        22,
        (0, 2.95, 0.7),
    )
    lathe(m, GLOW, [(0.11, -0.125), (0.0005, -0.126)], "#ffd9a0", 16, (0, 2.95, 0.7), None)
    return m


def canopy():
    m = Mesh()
    for x in (-1.7, 1.7):
        for z in (-1.7, 1.7):
            bars(m, WOOD, [(x, 0, z)], [(x * 0.98, 2.45, z * 0.98)], 0.11, 0.11, CEDAR, 0.015, (1, 0, 0))
    for s in (-1, 1):
        blocks(m, WOOD, (3.6, 0.1, 0.07), [(0, 2.44, s * 1.66)], CEDAR, 0.01)
        blocks(m, WOOD, (0.07, 0.1, 3.4), [(s * 1.66, 2.5, 0)], CEDAR, 0.01)
    U, V = np.meshgrid(np.linspace(-1, 1, 17), np.linspace(-1, 1, 17), indexing="ij")
    H = 2.56 + 0.62 * (1 - np.abs(U)) * (1 - np.abs(V)) + 0.25 * (1 - U * U) * (1 - V * V) * 0.6
    P = np.stack([U * 1.95, H - 0.06 * (np.abs(U) ** 8 + np.abs(V) ** 8), V * 1.95], -1)
    skin(m, CLOTH, P[:, ::-1], "#ffffff")
    skin(m, CLOTH, P - [0, 0.008, 0], "#e6decd")
    return m


def balance():
    m = Mesh()
    dice = np.random.default_rng(9)
    at = [(-1.9, 0.1), (-1.1, -0.3), (-0.2, 0.15), (0.7, -0.2), (1.6, 0.2)]
    for k, (x, z) in enumerate(at):
        lathe(
            m,
            WOOD,
            [(0.2, 0), (0.2, 0.2 + 0.07 * (k % 3)), (0.17, 0.24 + 0.07 * (k % 3)), (0.0005, 0.25 + 0.07 * (k % 3))],
            varied(dice, CEDAR, 1, 0.1)[0],
            14,
            (x, 0, z),
        )
    tube(m, WOOD, [(-1.7, 0.16, 1.0), (1.8, 0.2, 1.15)], 0.13, CEDAR, 12)
    return m


def pieces():
    fix = {"goods": PAINT, "painted_wood": TINT}
    return {
        "muskoka": game("seats", "chair_muskoka", **fix),
        "muskoka_wood": game("seats", "chair_muskoka_cedar", goods=PAINT),
        "muskoka_table": game("seats", "table_muskoka", goods=PAINT, painted_wood=WOOD),
        "hoop_vine": game("fixtures", "hoop_bikes"),
        "lamp_ash": game("fixtures", "lamp_cedar", goods=GLOW),
        "bench_high": bench_high,
        "bench_curve": bench_curve,
        "table_shared": table_shared,
        "cups": cups,
        "hammock": hammock,
        "tap": tap,
        "lamp_low": lamp_low,
        "canopy": canopy,
        "balance": balance,
    }
