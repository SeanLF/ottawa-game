import base64
import collections
import json
import re
import sys

import cv2
import numpy as np
import shapely
from scipy.ndimage import center_of_mass, label

import bushes
import clear
import roads
from land import CELL, HERE

BARE = {
    "pond",
    "pondIndex",
    "shore",
    "locks",
    "lane",
    "levels",
    "signs",
    "grain",
    "marks",
    "i",
    "j",
    "walls",
    "feet",
    "low",
    "roofs",
    "own",
    "sort",
    "links",
    "things",
    "paths",
    "ground",
    "n",
    "solid",
    "tops",
    "ms",
}
DRAWN = {"pave", "mask", "drive"}
TRUNK = 0.5
INSIDE = 0.32
WAY = 0.32


def picture(s):
    return cv2.imdecode(np.frombuffer(base64.b64decode(s.split(",")[1]), np.uint8), cv2.IMREAD_UNCHANGED)


def trees(d, x, y):
    t = np.frombuffer(base64.b64decode(d["trees"]), "<f4").reshape(-1, 6)
    real = t[:, 5] == 0
    return [
        ("real tree", t[real, :2], np.full(real.sum(), bushes.BOTH)),
        ("Solarpunk tree", t[~real, :2], np.full((~real).sum(), bushes.DREAM)),
    ]


def scatter(d, x, y):
    b = np.frombuffer(base64.b64decode(d["scatter"]), np.uint8).reshape(-1, 3).astype(float)
    return [("undergrowth", clear.settled(b[:, :2], x, y), np.full(len(b), bushes.DREAM))]


def shrubs(d, x, y):
    r = bushes.read(d["shrubs"])
    f = r.dtype.names
    at = np.c_[x + r[f[0]] / 512, y + r[f[1]] / 512]
    k = r[f[6]].astype(int)
    return [
        (bushes.KINDS[v] if v < len(bushes.KINDS) else str(v), at[k & 31 == v], (k & 96)[k & 31 == v])
        for v in np.unique(k & 31)
    ]


PLANTS = {"trees": trees, "scatter": scatter, "shrubs": shrubs}
ROOM = "stands there in reality; 1.5 m are free beside it, or it is at the kerb"
MAY = {
    ("real tree", "sidewalk"): ROOM,
    ("real tree", "path"): ROOM,
    ("planter", "sidewalk"): "a box beside a street tree",
    ("climber", "sidewalk"): "grows on the wall of a house",
    ("climber", "path"): "grows on the wall of a house",
    ("planter", "path"): "a box beside a street tree",
}


def pits(d, i, j, t):
    whole = roads.sheet(i, j, 2)
    m = (np.clip(whole, -1.9, 1.9) > 0.25) & (picture(d["pave"]).astype(float) < 128)
    parts, n = label(m)
    at = np.array(center_of_mass(m, parts, range(1, n + 1))).reshape(-1, 2)
    if not n:
        return []
    q = np.c_[i * CELL + (at[:, 1] + 0.5) * CELL / m.shape[1], j * CELL + (at[:, 0] + 0.5) * CELL / m.shape[0]]
    far = np.full(n, 99.0) if not len(t) else np.hypot(*(q[:, None] - t[None]).transpose(2, 0, 1)).min(1)
    return [(round(float(f), 1), *q[k].round(1).tolist()) for k, f in enumerate(far) if f > TRUNK]


def look(d):
    i, j = d["i"], d["j"]
    x, y = i * CELL, j * CELL
    new = set(d) - BARE - DRAWN - set(PLANTS)
    out = collections.defaultdict(list)
    if new:
        out["a list nobody checks"] = sorted(new)
    walk, path = roads.paving(i, j, INSIDE)
    road = roads.area(i, j, 1).buffer(-INSIDE)
    shapely.prepare(road)
    red = picture(d["mask"])[..., 2].astype(float)
    w = red.shape[0]
    for key, read in PLANTS.items():
        if not d.get(key):
            continue
        for kind, at, when in read(d, x, y):
            if kind == "real tree" and "pave" in d:
                out["pit without a trunk"] = pits(d, i, j, at)
            today, dream = when != bushes.DREAM, when != bushes.TODAY
            uv = np.clip(((at - [x, y]) / CELL * w).astype(int), 0, w - 1)
            way = (red[uv[:, 1], uv[:, 0]] - 128) / 16 > WAY
            for place, hit in (
                ("sidewalk", today & shapely.contains_xy(walk, *at.T)),
                ("road", today & shapely.contains_xy(road, *at.T)),
                ("path", dream & (way | shapely.contains_xy(path, *at.T))),
            ):
                if hit.any():
                    out[kind, place] += at[hit].round(1).tolist()
    return out


if __name__ == "__main__":
    name = re.search(r"cache/(\w+?\d+)_", (HERE / "tile.py").read_text())[1] if len(sys.argv) < 2 else sys.argv[1]
    files = [f for f in sorted((HERE / "cache").iterdir()) if re.fullmatch(name + r"_-?\d+_-?\d+\.json", f.name)]
    total = collections.Counter()
    where = {}
    for f in files:
        for k, v in look(json.loads(f.read_text())).items():
            total[k] += len(v)
            where.setdefault(k, []).extend(v[:3])
    bad = 0
    print(len(files), "blocks", name)
    for k in sorted(set(total) | {"pit without a trunk"}, key=str):
        why = MAY.get(k)
        wrong = total[k] > 0 and not why
        bad += wrong
        print(
            "over " if wrong else "fine ",
            k if isinstance(k, str) else f"{k[0]} on a {k[1]}",
            total[k],
            why or (where.get(k, [])[:6] if wrong else ""),
        )
    sys.exit(bad > 0)
