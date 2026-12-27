import base64
import collections
import functools
import io
import json
import math
import re
import sys

import bridges
import numpy as np
import shapely
import signals
from drives import drives
from land import CELL, HERE, ROOT
from PIL import Image

import drawn

BEHIND = 0.4
VERSION = re.search(r"cache/(s?t\d+)_", (HERE / "tile.py").read_text())[1]
SCALE = drawn.scale()
ASPHALT = {
    "Elgin beside the island of wish w-my20p246": (232, 140),
    "where Sean stood": (238, 125),
    "Metcalfe and Somerset": (376, -474),
}


@functools.lru_cache(400)
def picture(i, j, name):
    f = ROOT / f"grow/cache/{VERSION}_{i}_{j}.json"
    d = json.loads(f.read_text()) if f.exists() else {}
    return (
        np.asarray(Image.open(io.BytesIO(base64.b64decode(d[name].split(",")[-1]))).convert("RGB")).astype(float)
        if d.get(name)
        else None
    )


def read(x, y, name, colour):
    i, j = math.floor(x / CELL), math.floor(y / CELL)
    p = picture(i, j, name)
    if p is None:
        return None
    n = len(p)
    u, v = (min(n - 1.001, max(0, (q / CELL - k) * n - 0.5)) for q, k in ((x, i), (y, j)))
    a, b = int(u), int(v)
    s, t = u - a, v - b
    c = "RGB".index(colour)
    return float(
        (p[b, a, c] * (1 - s) + p[b, a + 1, c] * s) * (1 - t)
        + (p[b + 1, a, c] * (1 - s) + p[b + 1, a + 1, c] * s) * t
        - 128
    )


def edge(x, y):
    B, G, T = bridges.cover()
    return max(
        (G[k].boundary.distance(shapely.Point(x, y)) for k in T.query(shapely.Point(x, y), predicate="intersects")),
        default=None,
    )


def stands(x, y, _=0, high=None):
    rim = edge(x, y)
    if rim is not None and high is None:
        return "under a bridge", 9.0
    if high is not None:
        return (
            ("no bridge here", 9.0)
            if rim is None
            else ("on the road" if rim > 2.5 else "closer than 0.4 m" if rim > 2.1 else "", 2.5 - rim)
        )
    road = read(x, y, "drive", "R")
    if road is None:
        return "no picture", 9.0
    back = -road / SCALE
    own = read(x, y, "pave", "R")
    if own is not None:
        return (
            "on the road"
            if back < 0
            else "closer than 0.4 m"
            if back < BEHIND
            else "not on the sidewalk"
            if own < 0
            else ""
        ), back
    turf = read(x, y, "drive", "G") / 16
    apron = read(x, y, "mask", "G") / 16
    return (
        "on the road"
        if back < 0
        else "closer than 0.4 m"
        if back < BEHIND
        else "on grass"
        if turf > 0.1
        else "not on paving"
        if back > 3.4 and apron < 0
        else ""
    ), back


def check():
    if not edge(150, 445) or edge(150, 445) <= 2.5:
        sys.exit("the check cannot see the road on Plaza Bridge")
    blind = [n for n, (x, y) in ASPHALT.items() if read(x, y, "drive", "R") <= 0]
    if blind:
        sys.exit(f"the check cannot see the road at {blind}")
    net = json.loads(drives())
    s = json.loads(open(sys.argv[1]).read() if len(sys.argv) > 1 else (HERE / "cache/signals.json").read_text())
    s = s.get("signals", s)
    bad = []
    seen = 0
    lonely = []
    beyond = []
    how = [stands(*p) for p in s["poles"]]
    wrong = {k for k, (w, _) in enumerate(how) if w and w != "no picture"}
    hit = 0
    on = {}
    for h in s["heads"]:
        on.setdefault(h[5], set()).add(h[0])
    served = {}
    for j, o, t, z, f, k, ph, w in s["heads"]:
        if not w:
            served.setdefault(k, []).append((f, ph))
    for k, (x, y, r, axis) in enumerate(net["lights"]):
        c, _, A = signals.arms(net, k)
        for w in net["ways"]:
            if w[6] < 0:
                continue
            for end, lanes in ((1, w[2]), (0, w[3])):
                if not lanes:
                    continue
                p = np.array(w[9:], float).reshape(-1, 2)
                p = p if end else p[::-1]
                d = np.hypot(*(p - c).T)
                if d[-1] >= r or d[0] <= r:
                    continue
                hit += bool(on.get(k, set()) & wrong)
                ring = shapely.LineString(p).intersection(shapely.Point(c).buffer(r).exterior)
                q = (
                    np.array((ring.geoms[0] if hasattr(ring, "geoms") else ring).coords[0])
                    if not ring.is_empty
                    else p[-1]
                )
                l = shapely.LineString(p)
                m = l.project(shapely.Point(q))
                a, b = (np.array(l.interpolate(v).coords[0]) for v in (max(0, m - 3), m))
                h = (b - a) / max(1e-6, np.hypot(*(b - a)))
                seen += 1
                near = [
                    (abs(math.remainder(math.atan2(-h[1], -h[0]) - f, math.tau)), ph) for f, ph in served.get(k, [])
                ]
                if not near or min(near)[0] > 0.6:
                    (lonely if read(x, y, "drive", "R") is not None else beyond).append((round(x), round(y)))
                elif min(near)[1] != signals.phase(axis, h):
                    bad.append((round(x), round(y), round(float(h @ [math.cos(axis), math.sin(axis)]), 2)))
    print(
        seen,
        "streets into",
        len(net["lights"]),
        "crossings;",
        len(bad),
        "where the lamp and the cars disagree",
        bad[:6],
        ";",
        len(lonely),
        "without a lamp that faces them",
        lonely[:12],
        ";",
        len(beyond),
        "outside the drawn blocks",
    )
    twin = [
        (round(s["poles"][a][0]), round(s["poles"][a][1]))
        for a, b in shapely.STRtree(shapely.points([p[:2] for p in s["poles"]]))
        .query(shapely.points([p[:2] for p in s["poles"]]), predicate="dwithin", distance=signals.JOIN - 0.1)
        .T
        if a < b
    ]
    print(len(twin), "posts beside another post", twin[:6])
    print(
        len(s["poles"]),
        "poles:",
        dict(collections.Counter(w or "right" for w, _ in how)),
        ";",
        hit,
        "streets come to a crossing with a wrong pole; closest to the road",
        [
            (round(s["poles"][k][0]), round(s["poles"][k][1]), how[k][0], round(how[k][1], 2))
            for k in sorted(wrong, key=lambda k: how[k][1])[:8]
        ],
    )
    walk = collections.Counter(h[5] for h in s["heads"] if h[7])
    print(
        sum(walk.values()),
        "walk signs;",
        [(round(net["lights"][k][0]), round(net["lights"][k][1])) for k in range(len(net["lights"])) if not walk[k]][
            :12
        ],
        "crossings without one",
    )
    sys.exit(len(bad) > 2 or len(lonely) > 8 or len(wrong) > 0 or len(twin) > 0)


if __name__ == "__main__":
    check()
