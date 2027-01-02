import base64
import json
import sys
from pathlib import Path

import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1])

import west_block as w
from flat import flat
from mesh import GRAVEL, Mesh, tint

told = json.loads((Path(__file__).parent / "courtyard.json").read_text())
tile = json.loads(Path(sys.argv[2]).read_text())
x0, x1, z0, z1 = told["frame"]
by = told["inset"]
ring = [(x0 + by, z0 + by), (x1 - by, z0 + by), (x1 - by, z1 - by), (x0 + by, z1 - by)]
place, floor, shafts, bays = told["place"], told["floor"], told["shafts"], told["bays"]
side = tile["n"]
ground = np.frombuffer(base64.b64decode(tile["ground"]), np.float32).reshape(side, side)


def in_city(x, z):
    a = np.radians(told["turn"]) - place["turn"]
    return place["x"] + x * np.cos(a) - z * np.sin(a), place["y"] - x * np.sin(a) - z * np.cos(a)


def height(x, z):
    east, north = in_city(x, z)
    u, v = (east - tile["i"] * 128) / 2, (north - tile["j"] * 128) / 2
    a, b = int(u), int(v)
    p, q = u - a, v - b
    row = ground[b : b + 2, a : a + 2] @ [1 - p, p]
    return float(row @ [1 - q, q]) - place["z"] + floor["lift"]


mesh = Mesh()
for k, a in enumerate(ring):
    b = ring[(k + 1) % 4]
    length = w.span(a, b)
    count = int((length - 2 * bays["edge"]) / bays["apart"]) + 1
    places = tuple((length / 2 + (np.arange(count) - (count - 1) / 2) * bays["apart"]).round(3))
    w.range_(mesh, a, b, places, 190 + k, cut=(-by, -by), iron=False)
w.base(mesh, ring)
for k, at in enumerate(shafts["at"]):
    plan = w.ngon(8, shafts["wide"], np.array(at))
    w.shaft(mesh, plan, shafts["low"], shafts["high"], 200 + k, palette=w.PALE, slot=w.SMOOTH, length=(0.4, 0.8))
    w.cap(mesh, w.SMOOTH, plan, shafts["high"], w.DRESS)
w.wash(mesh)
xs, zs = (np.linspace(a, b, round((b - a) / floor["step"]) + 1) for a, b in zip(ring[0], ring[2], strict=True))
spots = np.array([[(x, height(x, z), z) for x in xs] for z in zs])
a, b, c, d = spots[:-1, :-1], spots[:-1, 1:], spots[1:, 1:], spots[1:, :-1]
tiles = np.concatenate([np.stack([a, b, c], 2).reshape(-1, 3, 3), np.stack([a, c, d], 2).reshape(-1, 3, 3)])
mesh.faces(GRAVEL, tiles, tint(GRAVEL, floor["tone"])[0], towards=[0, 1, 0])
print(
    json.dumps(
        {
            "opens": [in_city(*p) for p in ring],
            "walls": [[in_city(*p) for p in w.ngon(8, shafts["wide"], np.array(at))] for at in shafts["at"]],
        }
    )
)
Path(sys.argv[3]).write_text(json.dumps(flat(mesh)))
