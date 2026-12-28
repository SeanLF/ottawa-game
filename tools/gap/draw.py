import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1])

import numpy as np
import west_block as w
from mesh import NORMAL, PLACE, TINT, Mesh

told = json.loads((Path(__file__).parent / "gap.json").read_text())
mesh = Mesh()
for wall in told["walls"]:
    a, b = wall["a"], wall["b"]

    def fill(front, _, x=wall["light"]):
        for light in told["lights"]:
            front.add(w.slim(light["half"], light["spring"], light["top"]), x, light["y"])

    w.face(mesh, a, b, wall["seed"], fill, **w.FACE)
    w.stand(mesh, w.cornice(Mesh(), w.span(a, b)), a, b)
    w.slope(mesh, a, b, seed=wall["seed"], slot=w.BROWN)
out = {}
for slot, list_ in w.wash(mesh).flat().items():
    v, t = list_
    out[slot] = {
        "position": v[:, PLACE].round(4).ravel().tolist(),
        "normal": (v[:, NORMAL] / np.maximum(np.linalg.norm(v[:, NORMAL], axis=1), 1e-9)[:, None])
        .round(4)
        .ravel()
        .tolist(),
        "color": np.clip(v[:, TINT], 0, 1).round(4).ravel().tolist(),
        "index": t.ravel().tolist(),
    }
Path(sys.argv[2]).write_text(json.dumps(out))
