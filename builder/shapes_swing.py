from functools import partial

import numpy as np
from mesh import Mesh
from solids import slab, tube

from made import PAINT
from shapes_more import GALV

FRAME, CHAIN, SEAT, MAT = "#3f5b52", GALV, "#222426", "#34373a"
BAR, HALF, SEATS, APART = 2.38, 0.23, (-0.95, 0.95), 0.07
LOW, BELT = 0.53, 0.48


def frame(m, sides):
    for x in (-1.9, 1.9):
        top, out = np.array((x, BAR, 0)), x * 1.063
        for s in (-1, 1):
            tube(m, PAINT, [top, (out, -0.15, s * 1.12)], 0.045, FRAME, sides)
        t = 0.6
        brace = [top + t * (np.array((out, 0, s * 1.05)) - top) for s in (-1, 1)]
        tube(m, PAINT, brace, 0.028, FRAME, sides)
    tube(m, PAINT, [(-2.02, BAR, 0), (2.02, BAR, 0)], 0.055, FRAME, sides)


def links(m, x):
    turn = np.arange(6) * np.pi / 3
    for k, y in enumerate(np.arange(2.28, LOW, -APART)):
        across, along = np.cos(turn) * 0.019, np.sin(turn) * 0.045
        ring = [(x + a, y + b, 0) if k % 2 else (x, y + b, a) for a, b in zip(across, along, strict=True)]
        tube(m, PAINT, ring, 0.0055, CHAIN, 3, closed=True)


def hung(m, x, fine):
    for s in (-1, 1):
        end = x + s * HALF
        if fine:
            a = np.linspace(-0.4, np.pi, 8)
            hook = [(end, BAR + 0.068 * np.sin(v), 0.068 * np.cos(v)) for v in a[::-1]]
            tube(m, PAINT, [(end, 2.29, 0), *hook[1:]], 0.008, CHAIN, 6)
            links(m, end)
        else:
            tube(m, PAINT, [(end, BAR, 0), (end, LOW, 0)], 0.01, CHAIN, 3, caps=False)
        for z in (-0.065, 0.065):
            tube(m, PAINT, [(end, LOW + 0.015, 0), (end, BELT, z)], 0.008, CHAIN, 4)


def seat(m, x, sides):
    q = np.linspace(-1, 1, 9)
    path = np.stack([x + q * HALF, BELT - 0.05 * (1 - q**2), np.zeros(9)], 1)
    tube(m, PAINT, path, 0.085, SEAT, sides, flat=0.16)


def swing(level="near"):
    m = Mesh()
    frame(m, 12 if level == "near" else 5)
    if level == "speck":
        return m
    for x in SEATS:
        hung(m, x, level == "near")
        seat(m, x, 10 if level == "near" else 4)
        if level == "near":
            slab(m, PAINT, (x - 0.5, -0.04, -0.85), (x + 0.5, 0.014, 0.85), MAT, 0.008)
    return m


def pieces():
    return {
        "swing": swing,
        "swing__near": swing,
        "swing__far": partial(swing, "far"),
        "swing__speck": partial(swing, "speck"),
    }
