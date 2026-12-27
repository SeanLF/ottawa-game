import json
import pathlib
import sys

import numpy as np

W = pathlib.Path("/Users/sean/Developer/ottawa-workshop/source")
sys.dont_write_bytecode = True
sys.path.insert(0, str(W / "unreal/models"))
import cv2
import mesh
import shapely
from home import HERE
from land import world

P, T, *_ = world()
out = []
for f in sorted((HERE / "models").glob("*.json")):
    d = json.loads(f.read_text())
    v = np.concatenate(
        [
            p["POSITION"][p["triangles"].ravel()].reshape(-1, 3, 3)
            for p in mesh.read(HERE / f"models/raw/{d['file']}.glb").values()
        ]
    )
    v = v[(v[..., 1].max(1) > 2.5)]
    c, s = np.cos(d["turn"]), np.sin(d["turn"])
    x, y = v[..., 0], -v[..., 2]
    X, Y = d["x"] + c * x - s * y, d["y"] + s * x + c * y
    x0, y0 = int(X.min()) - 2, int(Y.min()) - 2
    w, h = int(X.max()) - x0 + 3, int(Y.max()) - y0 + 3
    m = np.zeros((h, w), np.uint8)
    for t in np.round(np.dstack([X - x0, Y - y0]) * 16).astype(np.int32):
        cv2.fillConvexPoly(m, t, 1, shift=4)
    own = []
    for k in T.query(shapely.box(x0, y0, x0 + w, y0 + h)):
        i, p, t = P[k]
        q = np.zeros((h, w), np.uint8)
        cv2.fillPoly(q, [np.round((np.array(p.exterior.coords) - [x0, y0]) * 16).astype(np.int32)], 1, shift=4)
        a = q.sum()
        if a and (q & m).sum() / max(a, p.area) > 0.4:
            own.append([i, t.get("name"), round(float((q & m).sum() / a), 2)])
    print(d["name"], (w, h), own[:9])
    d["own"] = [o[0] for o in own]
    d["r"] = round(max(w, h) / 2, 1)
    d["mx"], d["my"] = round(x0 + w / 2, 1), round(y0 + h / 2, 1)
    out.append(d)
(HERE / "page/models/index.json").write_text(json.dumps(out))
