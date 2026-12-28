import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1])

import numpy as np
import peace_tower as p
import shapely
from flat import flat
from gothic import Arch, bar, foil, louvres, ngon, pyramid, rectangle, shift
from mesh import METAL, SMOOTH, TINT, Mesh, plate, tint

told = json.loads((Path(__file__).parent / "peace.json").read_text())
HIGH, WIDE = 14.8, 1.0
TIERS = [2.95, 5.9, 8.85, 11.8]
PITCH, HOLE = 0.3, 0.2
LEAD = tint(SMOOTH, "#5d6460")[0]


def lattice(mesh, holes):
    heads = [shift(Arch.pointed(0.4, 13.2, 14.0).shape(0, 12.1), x) for x in (-0.5, 0.5)]
    cut = [*heads, foil(0, 14.25, 0.26)]
    if holes:
        cut += [
            rectangle(x - HOLE / 2, y - HOLE / 2, x + HOLE / 2, y + HOLE / 2)
            for x in (-0.82, -0.52, -0.22, 0.22, 0.52, 0.82)
            for y in np.arange(1.3, 11.7, PITCH)
            if min(abs(y - t) for t in TIERS) > 0.16
        ]
    stone = rectangle(-WIDE, 0, WIDE, HIGH).difference(shapely.union_all(cut))
    plate(mesh, SMOOTH, stone, -0.45, -0.58, p.STONE * (1 if holes else 0.72), p.STONE * 0.7)
    mesh.faces(METAL, [[(-1, 0, -0.85), (1, 0, -0.85), (1, HIGH, -0.85), (-1, HIGH, -0.85)]], 0.02)
    bar(mesh, SMOOTH, [(-0.5, 0), (-0.28, 0), (-0.28, 13.4), (-0.5, 13.4)], -0.08, 0.08, p.STONE)
    for y in TIERS:
        bar(mesh, SMOOTH, [(-0.5, y - 0.1), (-0.3, y - 0.1), (-0.3, y + 0.04), (-0.5, y + 0.12)], -WIDE, WIDE, p.STONE)
    bar(mesh, SMOOTH, [(-0.8, HIGH), (-0.12, HIGH), (-0.12, 15.5), (-0.3, 15.75), (-0.8, 15.75)], -WIDE, WIDE, p.STONE)


def jambs(mesh):
    steps = [(1.28, 0.0), (1.28, 0.08), (1.2, 0.1), (1.1, -0.05), (1.06, -0.2), (1.0, -0.3), (1.0, -1.35)]
    for side in (-1, 1):
        for (a, c), (b, d) in zip(steps[:-1], steps[1:], strict=True):
            quad = [(side * a, 0, c), (side * b, 0, d), (side * b, 19.1, d), (side * a, 19.1, c)]
            mesh.faces(SMOOTH, [quad], p.STONE, towards=[-side, 0, 0.6])


def gable(mesh):
    outline = shapely.Polygon([(-0.99, 0), (0.99, 0), (0.99, 0.95), (0, 2.85), (-0.99, 0.95)])
    door = Arch.pointed(0.3, 0.85, 1.4).shape(0, 0.12)
    plate(mesh, SMOOTH, outline.difference(door), 0.08, -0.46, p.STONE, LEAD)
    mesh.faces(METAL, [[(-0.4, 0, -0.2), (0.4, 0, -0.2), (0.4, 1.5, -0.2), (-0.4, 1.5, -0.2)]], 0.05)
    edge = outline.difference(shapely.affinity.translate(outline, 0, -0.24)).intersection(rectangle(-1, 0.7, 1, 3))
    plate(mesh, SMOOTH, edge, 0.18, 0.07, p.SOOT, LEAD)
    pyramid(mesh, SMOOTH, ngon(4, 0.09, (0, 0.05)), 2.75, ngon(4, 0.05, (0, 0.05)), 3.25, p.DARK)
    pyramid(mesh, SMOOTH, ngon(4, 0.14, (0, 0.05)), 3.2, ngon(4, 0.02, (0, 0.05)), 3.55, p.DARK)


def slot(holes):
    mesh = Mesh()
    lattice(mesh, holes)
    jambs(mesh)
    gable(mesh)
    mesh.join(louvres(0.99, 3.2), (0, 15.8, -0.8))
    small = [shift(Arch.pointed(0.4, 18.5, 19.1).shape(0, 15.75), x) for x in (-0.5, 0.5)]
    net = rectangle(-WIDE, 15.7, WIDE, 19.1).difference(shapely.union_all(small))
    plate(mesh, SMOOTH, net, -0.5, -0.75, p.STONE)
    return mesh


def tower(holes):
    mesh = Mesh()
    for turn in range(4):
        a = turn * np.pi / 2
        for x in told["slots"]:
            z = told["face"]
            at = (x * np.cos(a) + z * np.sin(a), told["foot"], -x * np.sin(a) + z * np.cos(a))
            mesh.join(slot(holes), at, a)
    for vertices, _ in mesh.slots[SMOOTH]:
        vertices[:, TINT] *= p.WORN
    return flat(mesh)


Path(sys.argv[2]).write_text(json.dumps({"holes": tower(True), "flat": tower(False)}))
