import json

import numpy as np

from home import HERE
from land import MX, MY, to

for n in ("building", "segment", "land"):
    x = []
    for e in json.loads((HERE / f"cache/ov_{n}.geojson").read_text())["features"]:
        g = e["geometry"]
        c = g["coordinates"]
        while isinstance(c[0], list):
            c = c[0]
        x.append(c[:2])
    a = np.array(x)
    q = np.array(to.transform(a[:, 0], a[:, 1])).T - [MX, MY]
    print(n, len(q), "x", np.percentile(q[:, 0], [1, 99]).round(), "y", np.percentile(q[:, 1], [1, 99]).round())
