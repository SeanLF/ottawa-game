import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[1])

import west_block as w
from flat import flat
from mesh import Mesh

told = json.loads((Path(__file__).parent / "west.json").read_text())
mesh = Mesh()
for wall in told["walls"]:
    a, b = wall["a"], wall["b"]

    def fill(front, _, x=wall["light"]):
        for light in told["lights"]:
            front.add(w.slim(light["half"], light["spring"], light["top"]), x, light["y"])

    w.face(mesh, a, b, wall["seed"], fill, **w.FACE)
    w.stand(mesh, w.cornice(Mesh(), w.span(a, b)), a, b)
    w.slope(mesh, a, b, seed=wall["seed"], slot=w.BROWN)
Path(sys.argv[2]).write_text(json.dumps(flat(w.wash(mesh))))
