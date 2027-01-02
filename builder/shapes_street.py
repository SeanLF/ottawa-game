import numpy as np
import shapely
from mesh import Mesh
from solids import about, bent, lathe, paint, sawn, skin, slab, tube

from made import AMBER, GREEN, PAINT, RED, STEEL, WALK

YELLOW, DARK, POLE, GREY = "#f0ab10", "#15181a", "#39423e", "#8d9291"


def foot(m, r, colour=POLE):
    lathe(
        m,
        PAINT,
        [
            (r * 2.1, 0),
            (r * 2.1, 0.03),
            (r * 1.9, 0.045),
            (r * 1.35, 0.05),
            (r * 1.25, 0.3),
            (r * 1.12, 0.33),
            (r, 0.36),
        ],
        colour,
        20,
    )
    for a in np.arange(4) * np.pi / 2 + 0.78:
        lathe(
            m,
            STEEL,
            [(0.017, 0.03), (0.017, 0.062), (0.009, 0.066), (0.009, 0.082), (0.0005, 0.084)],
            GREY,
            6,
            (np.cos(a) * r * 1.68, 0, np.sin(a) * r * 1.68),
        )


def signal_pole(high, r=0.095):
    m = Mesh()
    foot(m, r)
    tube(m, PAINT, [(0, 0.3, 0), (0, high * 0.5, 0), (0, high, 0)], [r, r * 0.86, r * 0.7], POLE, 16)
    lathe(
        m,
        PAINT,
        [(r * 0.74, high - 0.01), (r * 0.74, high + 0.02), (r * 0.4, high + 0.055), (0.0005, high + 0.065)],
        POLE,
        16,
    )
    slab(m, PAINT, (-0.055, 1.02, r * 0.8), (0.055, 1.2, r + 0.045), YELLOW, 0.012)
    lathe(
        m,
        PAINT,
        [(0.03, 0), (0.03, 0.012), (0.012, 0.018), (0.0005, 0.02)],
        "#e8ecec",
        12,
        (0, 1.1, r + 0.043),
        about([1, 0, 0], np.pi / 2),
    )
    return m


def beam(long):
    m = Mesh()
    up, low = 5.92, 5.42
    for y, z in ((up, 0), (low, 0)):
        tube(
            m,
            PAINT,
            bent([(0.0, y - 0.16, z), (0.35, y - 0.03, z), (long * 0.5, y + 0.05, z), (long + 0.25, y + 0.06, z)], 7),
            0.034,
            POLE,
            12,
        )
    n = max(2, round(long / 1.15))
    xs = np.linspace(0.5, long + 0.12, n + 1)
    lift = lambda x: 0.06 * np.clip(x / long, 0, 1)
    for k, (a, b) in enumerate(zip(xs, xs[1:])):
        lo, hi = (low, up) if k % 2 else (up, low)
        tube(m, PAINT, [(a, lo + lift(a) - 0.01, 0), (b, hi + lift(b) - 0.01, 0)], 0.013, POLE, 8)
    tube(m, PAINT, [(long + 0.2, low + 0.06, 0), (long + 0.2, up + 0.06, 0)], 0.02, POLE, 8)
    for y in (up - 0.16, low - 0.16):
        lathe(m, PAINT, [(0.115, -0.09), (0.12, -0.08), (0.12, 0.08), (0.115, 0.09)], POLE, 18, (0, y, 0))
    return m


def visor(m, y, z, r=0.158, deep=0.21):
    a = np.linspace(np.radians(-28), np.radians(208), 19)
    rows = [
        np.stack(
            [
                np.cos(a) * r,
                y + np.sin(a) * r,
                np.full(len(a), z) + (t * deep * (0.62 + 0.38 * np.clip(np.sin(a) + 0.45, 0, 1))),
            ],
            1,
        )
        for t in (0, 0.5, 1)
    ]
    rows = np.stack(rows)
    skin(m, PAINT, rows, YELLOW)
    skin(m, PAINT, (rows - [0, y, 0])[:, ::-1] * [0.972, 0.972, 1] + [0, y, 0], DARK)


def dome(m, slot, y, z, r=0.147):
    lathe(
        m,
        slot,
        [(r, 0), (r * 0.8, 0.014), (r * 0.45, 0.026), (0.0005, 0.03)],
        "#ffffff",
        20,
        (0, y, z),
        about([1, 0, 0], np.pi / 2),
    )


def signal_head():
    m = Mesh()
    plate = shapely.box(-0.31, -0.66, 0.31, 0.66).buffer(-0.09).buffer(0.09, 6)
    sawn(m, PAINT, plate, 0.012, YELLOW, (0, 0, 0.075))
    for k, (y, slot) in enumerate(((0.345, RED), (0, AMBER), (-0.345, GREEN))):
        slab(m, PAINT, (-0.172, y - 0.17, -0.09), (0.172, y + 0.17, 0.125), YELLOW, 0.022)
        lathe(
            m, PAINT, [(0.165, 0), (0.165, 0.01), (0.15, 0.012)], DARK, 24, (0, y, 0.122), about([1, 0, 0], np.pi / 2)
        )
        dome(m, slot, y, 0.13)
        visor(m, y, 0.128)
    for y in (0.5, -0.5):
        tube(m, PAINT, [(0, y * 0.6, -0.2), (0, y * 0.6, -0.06)], 0.024, POLE, 8)
    return m


def signal_walk():
    m = Mesh()
    slab(m, PAINT, (-0.235, -0.215, -0.1), (0.235, 0.215, 0.07), YELLOW, 0.03)
    slab(m, PAINT, (-0.2, -0.18, 0.06), (0.2, 0.18, 0.082), DARK, 0.008)
    m.faces(
        WALK,
        [[(-0.185, -0.165, 0.0835), (0.185, -0.165, 0.0835), (0.185, 0.165, 0.0835), (-0.185, 0.165, 0.0835)]],
        1.0,
    )
    for s in (-1, 1):
        m.faces(
            PAINT,
            [[(s * 0.232, 0.0, 0.07), (s * 0.232, 0.205, 0.07), (s * 0.232, 0.205, 0.2), (s * 0.232, 0.1, 0.15)]],
            paint(PAINT, YELLOW),
        )
    slab(m, PAINT, (-0.236, 0.2, 0.06), (0.236, 0.212, 0.205), YELLOW, 0.004)
    tube(m, PAINT, [(0, 0.08, -0.26), (0, 0.08, -0.08)], 0.02, POLE, 8)
    tube(m, PAINT, [(0, -0.08, -0.26), (0, -0.08, -0.08)], 0.02, POLE, 8)
    return m


def pieces():
    return {
        "signal_pole": lambda: signal_pole(6.1),
        "signal_post": lambda: signal_pole(5.0, 0.08),
        "signal_short": lambda: signal_pole(3.05, 0.06),
        **{f"signal_beam_{n}": (lambda n=n: beam(n)) for n in (3, 5, 8)},
        "signal_head": signal_head,
        "signal_walk": signal_walk,
    }
