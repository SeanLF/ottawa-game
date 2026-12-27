import json
import pathlib

import numpy as np
import pycolmap

W = pathlib.Path("winter")
pos = {p[0]: p for p in json.load(open(W / "pos.json"))}
for m in ("sparse/1", "sparse/2", "lens_RADIAL/sparse/0", "lens_RADIAL_FISHEYE/sparse/1"):
    if not (W / m).exists():
        continue
    r = pycolmap.Reconstruction(W / m)
    im = sorted((i for i in r.images.values() if i.has_pose), key=lambda i: i.name)
    C = np.array([i.projection_center() for i in im])
    g = np.array([[pos[i.name][2] * 78000, pos[i.name][1] * 111200] for i in im])
    a = np.linalg.norm(np.diff(C, axis=0), axis=1)
    b = np.linalg.norm(np.diff(g, axis=0), axis=1)
    k = np.median(b / np.maximum(a, 1e-9))
    bad = [
        (im[i].name[:5], im[i + 1].name[:5], round(float(a[i] * k), 1))
        for i in range(len(a))
        if a[i] * k > 4 * max(b[i], 2)
    ]
    cut = [-1] + [i for i in range(len(a)) if a[i] * k > 4 * max(b[i], 2)] + [len(a)]
    runs = []
    for x, y in zip(cut, cut[1:]):
        s = slice(x + 1, y + 1)
        if y - x > 5:
            runs.append(
                (
                    im[x + 1].name[:5],
                    im[y].name[:5],
                    y - x,
                    "rebuilt",
                    round(float(a[x + 1 : y].sum() * k)),
                    "GPS",
                    round(float(b[x + 1 : y].sum())),
                )
            )
    print(m, len(im), "jumps", bad[:6], "\n   runs", runs)
