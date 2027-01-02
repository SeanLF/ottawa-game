import base64
import functools
import importlib.util
import json
import re

import cv2
import numpy as np
import shapely

from land import CELL, HERE, ROOT

VERSION = re.search(r"cache/(s?t\d+)_", (HERE / "tile.py").read_text())[1]
SIDE = CELL * 2


def scale():
    return importlib.import_module("roads").SCALE if importlib.util.find_spec("roads") else 16


STEPS = {"road": scale(), "pave": 64, "turf": 16, "way": 16, "apron": 16, "wet": 16}
SEES = 120 / STEPS["road"]
BAND = 3.3
CROSSWALK = (5, 6)
TRUNKED = (12, 13)


def f4(s, w):
    return np.frombuffer(base64.b64decode(s or ""), "<f4").reshape(-1, w)


def picture(s):
    return cv2.imdecode(np.frombuffer(base64.b64decode(s.split(",")[-1]), np.uint8), cv2.IMREAD_COLOR)


def shrubs(code, i, j):
    raw = np.frombuffer(
        base64.b64decode(code or ""),
        np.dtype(
            [("u", "<u2"), ("v", "<u2"), ("high", "u1"), ("wide", "u1"), ("deep", "u1"), ("turn", "u1"), ("kind", "u1")]
        ),
    )
    return np.c_[
        i * CELL + raw["u"] / 512,
        j * CELL + raw["v"] / 512,
        raw["wide"] / 24,
        raw["high"] / 28,
        raw["kind"] >> 5,
        raw["kind"] & 31,
    ]


def grown(bush):
    t = bush[np.isin(bush[:, 5], TRUNKED)]
    return np.c_[t[:, :2], np.zeros(len(t)), t[:, 3], t[:, 2], t[:, 4] == 1]


def strip(road, turf, apron):
    return np.minimum(np.maximum(np.minimum(apron, -road), np.minimum(-road, BAND + road)), -turf)


@functools.lru_cache(1)
def built():
    f = HERE / f"cache/built_{VERSION}.json"
    return frozenset(map(tuple, json.loads(f.read_text()))) if f.exists() else None


@functools.lru_cache(260)
def block(i, j):
    f = ROOT / f"grow/cache/{VERSION}_{i}_{j}.json"
    if built() is not None and (i, j) not in built() or not f.exists():
        return None
    d = json.loads(f.read_text())
    m = picture(d["mask"])
    r = picture(d["drive"])
    paths = f4(d.get("paths"), 10)
    lanes = shapely.linestrings(paths[:, :4].reshape(-1, 2, 2)) if len(paths) else np.array([])
    g = f4(d["ground"], 1).reshape(d["n"], d["n"])
    bush = shrubs(d.get("shrubs"), i, j)
    return {
        "road": r[..., 2],
        "turf": r[..., 1],
        "pave": picture(d["pave"])[..., 0]
        if d.get("pave")
        else 128
        + 64
        * strip(
            *(
                (v.astype(np.float32) - 128) / STEPS[n]
                for n, v in (("road", r[..., 2]), ("turf", r[..., 1]), ("apron", m[..., 1]))
            )
        ),
        "way": m[..., 2],
        "apron": m[..., 1],
        "wet": m[..., 0],
        "trees": np.concatenate([f4(d["trees"], 6), grown(bush)]),
        "shrubs": bush[~np.isin(bush[:, 5], TRUNKED)],
        "lanes": lanes,
        "wide": paths[:, 4] / 2 if len(paths) else np.array([]),
        "ground": g,
    }


def painted(code, i, j):
    v = np.frombuffer(base64.b64decode(code or ""), "<i2")
    k = 0
    out = []
    while k < len(v):
        kind, wide, _, _, n = v[k : k + 5]
        at = v[k + 5 : k + 5 + 2 * n].reshape(-1, 2) / 100 + np.array([i, j]) * CELL
        k += 5 + 2 * n
        if kind in CROSSWALK and n > 1:
            out.append(shapely.LineString(at).buffer(wide / 200, cap_style="flat"))
    return out


@functools.lru_cache(1)
def crosswalks():
    out = []
    for f in (ROOT / "grow/cache").glob(f"{VERSION}_*_*.json"):
        i, j = map(int, f.stem.split("_")[1:])
        out += painted(json.loads(f.read_text()).get("marks"), i, j)
    return shapely.STRtree(out)


def of(x, y):
    return int(np.floor(x / CELL)), int(np.floor(y / CELL))


def sample(pts, names):
    pts = np.asarray(pts, float).reshape(-1, 2)
    out = {n: np.full(len(pts), -8.0) for n in names}
    ok = np.zeros(len(pts), bool)
    cells = np.floor(pts / CELL).astype(int)
    for c in np.unique(cells, axis=0):
        b = block(*map(int, c))
        at = (cells == c).all(1)
        if b is None:
            continue
        ok[at] = True
        u = np.clip((pts[at] - c * CELL) * 2 - 0.5, 0, SIDE - 1.001)
        a = u.astype(int)
        t = u - a
        for n in names:
            z = b[n]
            g = lambda p, q: z[p, q].astype(np.float32)
            v = (g(a[:, 1], a[:, 0]) * (1 - t[:, 0]) + g(a[:, 1], a[:, 0] + 1) * t[:, 0]) * (1 - t[:, 1]) + (
                g(a[:, 1] + 1, a[:, 0]) * (1 - t[:, 0]) + g(a[:, 1] + 1, a[:, 0] + 1) * t[:, 0]
            ) * t[:, 1]
            out[n][at] = (v - 128) / STEPS[n]
    return out, ok


def around(x, y, reach):
    return {of(x + a, y + b) for a in (-reach, reach) for b in (-reach, reach)}


def rows(name, x, y, reach):
    out = [
        t[(np.abs(t[:, 0] - x) < reach) & (np.abs(t[:, 1] - y) < reach)]
        for c in around(x, y, reach)
        if (b := block(*c))
        for t in [b[name]]
    ]
    return np.concatenate(out) if out else np.zeros((0, 6))


def stems(x, y, reach, city):
    T = rows("trees", x, y, reach)
    S = rows("shrubs", x, y, reach)
    T = T[T[:, 5] == 0] if city == 1 else T
    S = S[S[:, 4] != 1] if city == 1 else S[S[:, 4] != 2] if city == 2 else S
    return [(t[0], t[1], min(0.45, 0.1 + t[3] * 0.02) + 0.1, True) for t in T] + [
        (s[0], s[1], s[2] * 0.55, False) for s in S
    ]


def lanes(x, y, reach):
    here = shapely.Point(x, y)
    L = []
    W = []
    for c in around(x, y, reach):
        b = block(*c)
        if b and len(b["lanes"]):
            k = shapely.dwithin(b["lanes"], here, reach + 3)
            L += list(b["lanes"][k])
            W += list(b["wide"][k])
    return L, W


def slope(x, y, r=1.0):
    b = block(*of(x, y))
    if b is None:
        return 9.0
    g = b["ground"]
    n = len(g)
    u = np.clip((np.array([x, y]) - np.array(of(x, y)) * CELL) / 2, 0, n - 1.001)
    a = u.astype(int)
    h = g[a[1] : a[1] + 2, a[0] : a[0] + 2]
    return float(max(abs(h[0, 1] - h[0, 0]), abs(h[1, 0] - h[0, 0]), abs(h[1, 1] - h[0, 1])) / 2)


def ground(c, reach, step=0.5, least=16.0):
    n = int(reach / step)
    g = np.arange(-n, n + 1) * step
    at = np.stack(np.meshgrid(g, g), -1).reshape(-1, 2) + c
    f, ok = sample(at, ("road", "pave", "wet"))
    off = ((f["road"] < -0.2) & ok).reshape(len(g), -1).astype(np.uint8)
    _, name, stats, _ = cv2.connectedComponentsWithStats(off, connectivity=4)
    big = stats[:, cv2.CC_STAT_AREA] * step * step >= least
    big[0] = False
    return at, -f["road"], f["pave"], ok & big[name].ravel() & (f["wet"] < -0.3)
