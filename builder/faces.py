import functools
import json

import cv2
import numpy as np

from home import HERE

HOME = HERE / "cache/faces"


def crisp(f):
    m = cv2.imread(str(HOME / f), cv2.IMREAD_UNCHANGED)
    if m is None:
        return 0
    a = m[..., 3] > 200 if m.shape[2] == 4 else np.ones(m.shape[:2], bool)
    a = cv2.erode(a.astype(np.uint8), np.ones((9, 9))) > 0
    g = cv2.cvtColor(m[..., :3], cv2.COLOR_BGR2GRAY).astype(np.float32)
    if a.sum() < 400:
        return 0
    d = np.abs(cv2.Laplacian(g, cv2.CV_32F))[a]
    h, w = g.shape
    cells = [
        np.mean(np.abs(cv2.Laplacian(g[y : y + h // 3, x : x + w // 3], cv2.CV_32F)))
        for y in range(0, h - h // 3 + 1, h // 3)
        for x in range(0, w - w // 3 + 1, w // 3)
        if a[y : y + h // 3, x : x + w // 3].mean() > 0.6
    ] or [d.mean()]
    return float(min(np.mean(d), np.percentile(cells, 20) * 1.6) / (g[a].std() + 8) * 30)


@functools.lru_cache(1)
def faces():
    f = HERE / "cache/faces.json"
    if not f.exists():
        return b"[]"
    out = []
    for o, l in json.loads(f.read_text()).items():
        for q in l:
            if not (HOME / q["file"]).exists():
                continue
            q["crisp"] = round(crisp(q["file"]), 2)
            q["own"] = o
            out.append(q)
    seen = set(json.loads((HERE / "faces-seen.json").read_text()))
    return json.dumps([q for q in out if q["file"] in seen], separators=(",", ":")).encode()


if __name__ == "__main__":
    l = json.loads(faces())
    print(len(l))
    a = [
        (round(crisp(q["file"]), 1), q["file"], q["street"])
        for v in json.loads((HERE / "cache/faces.json").read_text()).values()
        for q in v
        if q["checks"] > 0
    ]
    print(sorted(a, reverse=True))
