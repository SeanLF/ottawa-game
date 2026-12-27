import json
import pathlib
import sys
import time

import numpy as np

W = pathlib.Path("/Users/sean/Developer/ottawa-workshop/source")
sys.dont_write_bytecode = True
sys.path.insert(0, str(W / "unreal/models"))
import mesh

keep = mesh.write
from importlib import import_module

import build

sys.path.append(str(pathlib.Path(__file__).parent))
from land import CHUNK, KX, KZ, LAT, LON, MX, MY, PAD, heights, to

known = {}
for l in json.loads(
    pathlib.Path("/Users/sean/Developer/ottawa-workshop/first-site/site/data/landmarks.json").read_text()
)["landmarks"]:
    known.setdefault(l["name"], l)


def spot(x, z):
    e, n = to.transform(LON + x / KX, LAT - z / KZ)
    return e - MX, n - MY


def ground(x, y):
    a, b = int(np.floor(x / CHUNK)), int(np.floor(y / CHUNK))
    g, _ = heights(a, b)
    return float(g[int(y - b * CHUNK + PAD), int(x - a * CHUNK + PAD)])


out = pathlib.Path(__file__).parent / "models"
for name in sys.argv[1:]:
    t = time.time()
    title, module, frame = build.PLANS[name]
    d = known[frame]
    m = mesh.Mesh().join(import_module(module).build())
    tri, size = keep(out / "raw" / f"{build.slug(name)}.glb", m, d["turn"])
    zt, (x, z), *over = build.ZERO[name if name in build.ZERO else frame]
    b = known[zt]
    at = mesh.turned(b["turn"]) @ [x, 0, z] + [b["x"], 0, b["z"]]
    X, Y = spot(d["x"], d["z"])
    X2, Y2 = spot(d["x"] + 100, d["z"])
    zero = ground(*spot(at[0], at[2])) + sum(over)
    (out / f"{build.slug(name)}.json").write_text(
        json.dumps(
            {
                "name": title,
                "file": build.slug(name),
                "x": round(X, 2),
                "y": round(Y, 2),
                "z": round(zero, 2),
                "turn": float(np.arctan2(Y2 - Y, X2 - X)),
            }
        )
    )
    print(
        f"{name}: {tri:,} triangles {size / 1e6:.0f} MB at {X:.0f},{Y:.0f} zero {zero:.1f}, {time.time() - t:.1f} s",
        flush=True,
    )
