import json
import math
import os
import pathlib
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, map_coordinates
from scipy.optimize import least_squares
from scipy.spatial import cKDTree

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import looks
from looks import LENSES, PHOTOS, RAYS, WORK, Town, kinds

OUT, INDEX = HERE / "cache/faces", HERE / "cache/faces.json"
DENSE, WIDE, NEAR, ROUGH = 40, 1024, 32, 0.7
RULE = {"miss": 0.6, "free": 0.6, "straight": 0.7}
STREETS = (
    "Rideau Street",
    "Mackenzie Avenue",
    "Wellington Street",
    "Elgin Street",
    "O'Connor Street",
    "Bank Street",
    "Metcalfe Street",
    "Slater Street",
    "Sparks Street",
    "William Street",
    "George Street",
    "York Street",
    "Clarence Street",
    "Dalhousie Street",
)


def project(P, pose, lens, w, h):
    x, y, z, look, pitch, roll = pose[:6]
    d = P - [x, y, z]
    c, s = math.cos(look), math.sin(look)
    a, b, u = c * d[:, 0] + s * d[:, 1], -s * d[:, 0] + c * d[:, 1], d[:, 2]
    c, s = math.cos(pitch), math.sin(pitch)
    a, u = c * a + s * u, -s * a + c * u
    c, s = math.cos(roll), math.sin(roll)
    b, u = c * b - s * u, s * b + c * u
    front = np.maximum(a, 1e-3)
    p, q = -b / front, -u / front
    side = max(w, h)
    r = np.hypot(p, q)
    t = np.arctan(r)
    m = np.where(r > 1e-6, bend(t, lens) / np.maximum(r, 1e-6), 1)
    return p * m * lens[0] * side + w / 2, q * m * lens[1] * side + h / 2, (a > 0.3) & (t < 1.2)


def full(lens):
    return tuple(lens) if isinstance(lens, (tuple, list)) else (lens, lens, 1 / 3, 2 / 15, 17 / 315, 62 / 2835)


def bend(t, lens):
    t2 = t * t
    return t * (1 + t2 * (lens[2] + t2 * (lens[3] + t2 * (lens[4] + t2 * lens[5]))))


def unproject(u, v, lens, w, h):
    side = max(w, h)
    p, q = (u - w / 2) / (lens[0] * side), (v - h / 2) / (lens[1] * side)
    r = np.hypot(p, q)
    table = np.linspace(0, 1.3, 1300)
    s = np.where(
        r > 1e-6, np.tan(np.interp(r, np.maximum.accumulate(bend(table, lens)), table)) / np.maximum(r, 1e-6), 1
    )
    d = np.stack([np.ones_like(p), -p * s, -q * s], -1)
    return d / np.linalg.norm(d, axis=-1, keepdims=True)


def outward(d, look, pitch, roll):
    c, s = math.cos(roll), math.sin(roll)
    a, b, u = d[:, 0], c * d[:, 1] + s * d[:, 2], -s * d[:, 1] + c * d[:, 2]
    c, s = math.cos(pitch), math.sin(pitch)
    a, u = c * a - s * u, s * a + c * u
    c, s = math.cos(look), math.sin(look)
    return np.stack([c * a - s * b, s * a + c * b, u], -1)


def segments(grey, keep, least):
    found = cv2.createLineSegmentDetector().detect(grey)[0]
    if found is None:
        return np.zeros((0, 4))
    found = found.reshape(-1, 4)
    size = np.hypot(found[:, 2] - found[:, 0], found[:, 3] - found[:, 1])
    mid = ((found[:, :2] + found[:, 2:]) / 2).astype(int)
    return found[(size > least) & keep[mid[:, 1].clip(0, keep.shape[0] - 1), mid[:, 0].clip(0, keep.shape[1] - 1)]]


def outline(view, x, y, z):
    k = np.arange(RAYS)
    last = (view["rise"] < view["sky"][:, None] - 1e-9).sum(1)
    far = view["far"][k, last]
    ok = np.isfinite(far) & (view["sky"] > 0.01)
    way = np.stack([np.cos(k * 2 * np.pi / RAYS), np.sin(k * 2 * np.pi / RAYS)], 1)
    top = np.c_[x + way[:, 0] * far, y + way[:, 1] * far, z + np.tan(view["sky"]) * far][ok]
    tag = np.zeros(ok.sum())
    sides = []
    for i in range(RAYS):
        j = (i + 1) % RAYS
        if ok[i] and ok[j] and abs(view["sky"][i] - view["sky"][j]) > 0.03 or ok[i] != ok[j]:
            m = i if view["sky"][i] > view["sky"][j] else j
            low = max(0.0, min(view["sky"][i], view["sky"][j]))
            if ok[m]:
                e = np.linspace(low, view["sky"][m], max(3, int((view["sky"][m] - low) / 0.012)))
                sides.append(
                    np.c_[
                        np.full(len(e), x + way[m, 0] * far[m]),
                        np.full(len(e), y + way[m, 1] * far[m]),
                        z + np.tan(e) * far[m],
                    ]
                )
    if sides:
        s = np.concatenate(sides)
        return np.concatenate([top, s]), np.r_[tag, np.ones(len(s))]
    return top, tag


def borders(what):
    h, w = what.shape
    kind = kinds(what)
    house, sky, floor = kind == 0, kind == 1, kind == 2
    grow = lambda m, n=3: cv2.dilate(m.astype(np.uint8), np.ones((n, n), np.uint8)) > 0
    roof, foot = grow(house) & grow(sky), grow(house) & grow(floor)
    hidden = grow((what == 8) | ((what >= 5) & (what <= 7)) | (what >= 11), 9)
    return roof, foot, hidden


def refine(world, row, lens, rough, free=False):
    _, look, pitch, x, y, z = rough[:6]
    what = np.asarray(Image.open(WORK / f"{row['key']}.png"))
    h, w = what.shape
    roof, foot, hidden = borders(what)
    if roof.sum() < 60:
        return None
    near = distance_transform_edt(~roof)
    near_foot = distance_transform_edt(~foot) if foot.sum() > 60 else None
    grey = cv2.cvtColor(np.asarray(Image.open(PHOTOS / f"{row['key']}.jpg").convert("RGB")), cv2.COLOR_RGB2GRAY)
    lines = segments(grey, (what == 2) | (what == 3), 22 * w / 640)
    if len(lines) < 15:
        return None
    heavy = np.sqrt(np.hypot(lines[:, 2] - lines[:, 0], lines[:, 3] - lines[:, 1]).clip(0, 120 * w / 640))
    heavy /= math.sqrt((heavy**2).sum())
    pose = np.array([x, y, z, look, pitch, 0.0, 0.0, 0.0])
    scale = np.array([1, 1, 0.2, 0.02, 0.02, 0.01, 0.04, 0.03])
    loose = np.r_[np.ones(6), [1.0, 1.0] if free else [1e3, 1e3]]
    glass = lambda p: (lens[0] * math.exp(p[6]), lens[1] * math.exp(p[6]), lens[2] + p[7], *lens[3:])
    for turn in range(2):
        view = world.around(pose[0], pose[1], pose[2])
        if view is None:
            return None
        P, _ = outline(view, pose[0], pose[1], pose[2])
        k = np.arange(0, RAYS)
        far = view["far"][:, 0]
        ok = np.isfinite(far) & (far < 40)
        way = np.stack([np.cos(k * 2 * np.pi / RAYS), np.sin(k * 2 * np.pi / RAYS)], 1)[ok]
        feet = np.c_[pose[0] + way[:, 0] * far[ok], pose[1] + way[:, 1] * far[ok]]
        feet = np.c_[feet, [world.ground(*f) for f in feet]]

        close = np.unique(view["id"][:, 0][far < 60])
        F = world.F[np.isin(world.own, close) & (np.linalg.norm(world.mid - pose[:2], axis=1) - world.half < 60)]
        turns = np.arctan2(F[:, 3] - F[:, 1], F[:, 2] - F[:, 0]) % np.pi
        size = np.hypot(F[:, 3] - F[:, 1], F[:, 2] - F[:, 0])
        bins = np.bincount((np.degrees(turns) / 3).astype(int) % 60, size, 60)
        ways = [np.array([0, 0, 1.0])]
        for k3 in np.argsort(-bins)[:4]:
            if bins[k3] > 0.12 * bins.sum():
                near_bin = np.abs((np.degrees(turns) - k3 * 3 - 1.5 + 90) % 180 - 90) < 3
                m = np.angle((size[near_bin] * np.exp(2j * turns[near_bin])).sum()) / 2
                ways.append(np.array([math.cos(m), math.sin(m), 0]))
        ways = np.array(ways)

        def lean(p):
            g = glass(p)
            m = np.cross(unproject(lines[:, 0], lines[:, 1], g, w, h), unproject(lines[:, 2], lines[:, 3], g, w, h))
            m = outward(m / np.linalg.norm(m, axis=1, keepdims=True), p[3], p[4], p[5])
            return np.degrees(np.abs(np.arcsin((m @ ways.T).clip(-1, 1)))).min(1)

        def seen(p, pts):
            u, v, ok = project(pts, p, glass(p), w, h)
            ok &= (u > 2) & (u < w - 3) & (v > 2) & (v < h - 3)
            ok[ok] &= ~hidden[v[ok].astype(int), u[ok].astype(int)]
            return ok

        use, use_foot = P[seen(pose, P)], feet[seen(pose, feet)]
        if len(use) < 15:
            return None
        base = np.array([x, y, z, look, pitch, 0.0, 0.0, 0.0])

        def cost(q):
            p = base + q * scale
            u, v, _ = project(use, p, glass(p), w, h)
            out = [
                np.minimum(map_coordinates(near, [v.clip(0, h - 1), u.clip(0, w - 1)], order=1) * 640 / w, 25)
                / math.sqrt(len(use))
            ]
            if near_foot is not None and len(use_foot) > 10:
                u, v, _ = project(use_foot, p, glass(p), w, h)
                out.append(
                    0.5
                    * np.minimum(
                        map_coordinates(near_foot, [v.clip(0, h - 1), u.clip(0, w - 1)], order=1) * 640 / w, 25
                    )
                    / math.sqrt(len(use_foot))
                )
            return np.r_[np.concatenate(out), 3 * heavy * np.minimum(lean(p), 8), 0.12 * q * loose]

        q = least_squares(cost, (pose - base) / scale, loss="soft_l1", f_scale=0.3, diff_step=1e-3, max_nfev=40).x
        pose = base + q * scale
    u, v, _ = project(use, pose, glass(pose), w, h)
    tilt = lean(pose)
    miss = map_coordinates(near, [v.clip(0, h - 1), u.clip(0, w - 1)], order=1)
    miss = miss * 640 / w
    view = world.around(pose[0], pose[1], pose[2])
    if view is None:
        return None
    ends, _ = outline(view, pose[0], pose[1], pose[2])
    a, b, ok = project(ends, pose, glass(pose), w, h)
    ok &= (a > -20) & (a < w + 20) & (b > -20) & (b < h + 20)
    if ok.sum() < 15:
        return None
    rim = np.argwhere(roof & ~hidden)[:, ::-1]
    back = (
        float((cKDTree(np.c_[a[ok], b[ok]]).query(rim[:: max(1, len(rim) // 1500)])[0] * 640 / w < 14).mean())
        if len(rim)
        else 0.0
    )
    return {
        "back": back,
        "pose": pose[:6].tolist(),
        "bend": pose[6:].tolist(),
        "lens": list(glass(pose)),
        "lean": float(np.median(tilt)),
        "true": float((heavy**2)[tilt < 1.5].sum()),
        "px": float(np.median(miss)),
        "px80": float(np.percentile(miss, 80)),
        "n": int(len(use)),
    }


def walls(world):
    import shapely

    from land import world as town

    _, _, L, _, *_ = town()
    named = [
        (l, t["name"])
        for l, t in L
        if t.get("name") and t["highway"] not in ("footway", "path", "cycleway", "steps", "service")
    ]
    tree = shapely.STRtree([l for l, _ in named])
    F, own = world.F, world.own
    count, out = {}, []
    for k in range(len(F)):
        o = int(own[k])
        count[o] = count.get(o, -1) + 1
        a, b = F[k, :2], F[k, 2:4]
        size = float(np.linalg.norm(b - a))
        if size < 3 or F[k, 5] - F[k, 4] < 2.8:
            continue
        n = np.array([(b - a)[1], -(b - a)[0]]) / size
        mid = (a + b) / 2 + n * 3
        road = tree.nearest(shapely.Point(mid))
        out.append(
            {
                "k": k,
                "own": o,
                "wall": count[o],
                "a": a,
                "b": b,
                "n": n,
                "size": size,
                "z0": F[k, 4],
                "z1": F[k, 5],
                "street": named[road][1],
                "far": named[road][0].distance(shapely.Point(mid)),
            }
        )
    return out


def edge_shift(strip, px, reach=1.0):
    k = np.arange(-int(reach * px), int(reach * px) + 1)
    near = strip * np.exp(-0.5 * (k / (0.6 * px)) ** 2)
    best = int(near.argmax())
    return k[best] / px, float(strip[best] / max(np.median(strip), 1e-6))


def flatten(row, lens, pose, wall, blockers, ground):
    size, z0 = wall["size"], max(wall["z0"], ground)
    tall = wall["z1"] - z0
    px = min(DENSE, WIDE / size)
    pad = 1.2
    w, h = int((size + 2 * pad) * px), int((tall + 2 * pad) * px)
    if h < 40 or w < 40:
        return None
    pic = np.asarray(Image.open(PHOTOS / f"{row['key']}.jpg").convert("RGB"))
    what = np.asarray(Image.open(WORK / f"{row['key']}.png"))
    ph, pw = what.shape
    vv, uu = np.mgrid[0:h, 0:w]
    along, up = (uu + 0.5) / px - pad, tall + pad - (vv + 0.5) / px
    t = (wall["b"] - wall["a"]) / size
    P = np.c_[wall["a"][0] + t[0] * along.ravel(), wall["a"][1] + t[1] * along.ravel(), z0 + up.ravel()]
    u, v, ok = project(P, pose, lens, pw, ph)
    ok &= (u > 2) & (u < pw - 3) & (v > 2) & (v < ph - 3) & ~((v > 0.88 * ph) & (u < 0.24 * pw))
    mu, mv = u.reshape(h, w).astype(np.float32), v.reshape(h, w).astype(np.float32)
    flat = cv2.remap(pic, mu, mv, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    kind = cv2.remap(what, mu, mv, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE)
    ok = ok.reshape(h, w)
    ok &= np.interp(along[0], *blockers)[None] < up + z0
    solid = (kind >= 2) & (kind <= 4)
    thin = ((kind >= 5) & (kind <= 7)) | (kind >= 11)
    wide = int(0.3 * px) // 2 * 2 + 1
    bad = (cv2.dilate((~solid).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) | (
        cv2.dilate(thin.astype(np.uint8), np.ones((wide, wide), np.uint8)) > 0
    )
    grey = cv2.GaussianBlur(cv2.cvtColor(flat, cv2.COLOR_RGB2GRAY).astype(np.float32), (0, 0), 0.06 * px + 0.5)
    gx = np.abs(cv2.Sobel(grey, cv2.CV_32F, 1, 0))
    n, shifts = int(px), []
    for x in (pad, size + pad):
        c = int(x * px)
        zone = ok[:, max(0, c - n) : c + n + 1]
        strip = np.where(zone, gx[:, max(0, c - n) : c + n + 1], np.nan)
        enough = np.isfinite(strip).mean(0)
        if strip.shape[1] == 2 * n + 1 and enough.min() > 0.3:
            shifts.append(edge_shift(np.nanmean(strip, 0), px))
        else:
            shifts.append((0.0, 0.0))
    top = None
    c = int(pad * px)
    sky = (kind == 10) & ok
    cols = slice(int((pad + 0.3) * px), int((pad + size - 0.3) * px))
    if c > 2:
        lower = np.where(ok[:, cols] & solid[:, cols], np.arange(h)[:, None], h).min(0)
        above = sky[: max(1, c + 2 * n), cols].any(0) & (lower < h)
        if above.mean() > 0.25:
            top = float(np.median(lower[above]) / px - pad)
    inner = (slice(int(pad * px), int((pad + tall) * px)), slice(int(pad * px), int((pad + size) * px)))
    return {
        "rgb": flat[inner],
        "free": (ok & ~bad)[inner],
        "reach": ok[inner],
        "px": px,
        "z0": z0,
        "left": shifts[0],
        "right": shifts[1],
        "top": top,
    }


def blockers(world, wall, eye):
    t = (wall["b"] - wall["a"]) / wall["size"]
    s = np.linspace(0, wall["size"], max(8, int(wall["size"] * 2)))
    P = wall["a"] + t * s[:, None] + wall["n"] * 0.05
    near = np.where(np.linalg.norm(world.mid - (wall["a"] + wall["b"]) / 2, axis=1) - world.half < 60)[0]
    near = near[near != wall["k"]]
    SA, SB, ST = world.F[near, :2], world.F[near, 2:4], world.F[near, 5]
    e, f, g = (eye[:2] - P)[:, None], (SB - SA)[None], SA[None] - P[:, None]
    den = e[..., 0] * f[..., 1] - e[..., 1] * f[..., 0]
    den = np.where(np.abs(den) < 1e-9, 1e-9, den)
    u = (g[..., 0] * f[..., 1] - g[..., 1] * f[..., 0]) / den
    v = (g[..., 0] * e[..., 1] - g[..., 1] * e[..., 0]) / den
    hit = (u > 1e-3) & (u < 0.999) & (v > 0) & (v < 1)
    need = eye[2] + (ST[None] + 0.3 - eye[2]) / np.maximum(1 - u, 1e-3)
    need = np.where(ST[None] > eye[2] - 1, need, -99)
    return s, np.where(hit, need, -99).max(1, initial=-99)


def worth(wall, pose):
    c = np.array(pose[:2])
    out = (c - wall["a"]) @ wall["n"]
    if out < 1.5 or out > NEAR:
        return 0.0
    t = (wall["b"] - wall["a"]) / wall["size"]
    foot = (c - wall["a"]) @ t
    lo, hi = max(0, foot - 1.4 * out), min(wall["size"], foot + 1.4 * out)
    if hi - lo < 3:
        return 0.0
    mid = wall["a"] + t * (lo + hi) / 2
    way = np.arctan2(*(mid - c)[::-1])
    turn = abs((way - pose[3] + np.pi) % (2 * np.pi) - np.pi)
    return (hi - lo) / wall["size"] ** 0.5 / max(out, 7) * max(0.0, math.cos(turn)) ** 2


def best_span(free, reach, px):
    col = free.mean(0)
    rows = free.mean(1)
    tall = np.where(rows > 0.45 * max(rows.max(), 1e-6))[0]
    if not len(tall):
        return None
    top = int(tall[0])
    col = free[top:].mean(0)
    good = np.convolve(col, np.ones(int(px)) / int(px), "same") > 0.5
    edge = np.flatnonzero(np.diff(np.r_[0, good.astype(int), 0]))
    if not len(edge):
        return None
    runs = edge.reshape(-1, 2)
    lo, hi = runs[np.argmax(runs[:, 1] - runs[:, 0])]
    return top, int(lo), int(hi)


def judge(row, lens, pose, wall, world):
    ground = min(world.ground(*wall["a"]), world.ground(*wall["b"]))
    f = flatten(row, lens, pose["pose"], wall, blockers(world, wall, np.array(pose["pose"][:3])), ground)
    if f is None:
        return None, "small"
    span = best_span(f["free"], f["reach"], f["px"])
    if span is None:
        return None, "hidden"
    top, lo, hi = span
    wide, tall = (hi - lo) / f["px"], (f["free"].shape[0] - top) / f["px"]
    if wide < min(4, 0.6 * wall["size"]) or tall < min(3, 0.6 * (wall["z1"] - f["z0"])):
        return None, "too little in view"
    free = f["free"][top:, lo:hi]
    cover = float(free.mean())
    if cover < RULE["free"]:
        return None, "hidden"
    out = abs((np.array(pose["pose"][:2]) - wall["a"]) @ wall["n"])
    focal = lens[0] * 640
    cut = f["rgb"][top:, lo:hi]
    if np.median(cut[free]) < 28:
        return None, "too dark"
    small = min(1.0, 1.3 * focal / max(out, 5) / f["px"])
    grey = cv2.resize(cv2.cvtColor(cut, cv2.COLOR_RGB2GRAY), None, fx=small, fy=small, interpolation=cv2.INTER_AREA)
    line = segments(grey, cv2.resize(free.astype(np.uint8), grey.shape[::-1], interpolation=cv2.INTER_NEAREST) > 0, 12)
    turn = np.degrees(np.arctan2(line[:, 3] - line[:, 1], line[:, 2] - line[:, 0]))
    size = np.hypot(line[:, 3] - line[:, 1], line[:, 2] - line[:, 0])
    flat, tall_ = np.abs((turn + 90) % 180 - 90), np.abs(turn % 180 - 90)
    if size[(flat < 25) | (tall_ < 25)].sum() < 1.5 * sum(grey.shape):
        return None, "nothing to check"
    straight = [
        size[d < 3].sum() / max(size[d < 25].sum(), 1e-6)
        for d in (flat, tall_)
        if size[d < 25].sum() > 0.25 * size.sum()
    ]
    if min(straight) < RULE["straight"]:
        return None, "leans"
    miss = [pose["px"] * out / focal]
    sure = []
    for shift, power in (f["left"], f["right"]):
        if power > 2.2:
            sure.append(shift)
            miss.append(abs(shift))
    if f["top"] is not None:
        sure.append(f["top"])
        miss.append(abs(f["top"]))
    worst = max(miss)
    score = float(np.clip(cover * (1 - 0.5 * worst / RULE["miss"]) * min(1, focal / max(out, 6) / 28) ** 0.5, 0, 1))
    whole = min(1.0, wide / wall["size"]) * min(1.0, tall / max(wall["z1"] - f["z0"], 1))
    score *= whole**0.5
    if worst > RULE["miss"]:
        return None, "edges off"
    return {
        "f": f,
        "span": span,
        "cover": cover,
        "whole": whole,
        "score": score,
        "miss": worst,
        "checks": len(sure),
        "straight": float(min(straight)),
        "out": out,
    }, ""


def save(name, got, wall, credit):
    f, (top, lo, hi) = got["f"], got["span"]
    rgb, free = f["rgb"][top:, lo:hi].astype(np.float32), f["free"][top:, lo:hi]
    linear = looks.straight(rgb)
    light = float(np.median(linear[free].mean(-1)))
    gain = float(np.clip(0.16 / max(light, 1e-3), 0.8, 2.2))
    linear = np.clip(linear * gain, 0, 1)
    rgb = np.where(linear <= 0.0031308, 12.92 * linear, 1.055 * linear ** (1 / 2.4) - 0.055) * 255
    rgb[~free] = np.median(rgb[free], 0)
    mask = cv2.GaussianBlur(cv2.erode(free.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.2)
    OUT.mkdir(parents=True, exist_ok=True)
    tmp = OUT / f"{name}.tmp.webp"
    Image.fromarray(np.dstack([rgb, mask * 255]).round().astype(np.uint8)).save(tmp, quality=84, method=4)
    os.replace(tmp, OUT / f"{name}.webp")
    t, px = (wall["b"] - wall["a"]) / wall["size"], f["px"]
    a, b = wall["a"] + t * lo / px, wall["a"] + t * hi / px
    r = lambda v: round(float(v), 2)
    return {
        "ax": r(a[0]),
        "ay": r(a[1]),
        "bx": r(b[0]),
        "by": r(b[1]),
        "z0": r(f["z0"]),
        "z1": r(f["z0"] + (f["rgb"].shape[0] - top) / px),
        "file": f"{name}.webp",
        "cover": r(got["cover"]),
        "score": r(got["score"]),
        "miss": r(got["miss"]),
        "whole": r(got["whole"]),
        "size": r(wall["size"]),
        "checks": got["checks"],
        "straight": r(got["straight"]),
        "credit": credit,
    }


def mark(fit):
    return (fit["px"] + 0.5 * fit["px80"] + 1) / max(fit["true"] * fit["back"], 0.02)


def differs(f, g):
    return (
        math.dist(f["pose"][:2], g["pose"][:2]) > 5
        or abs((f["pose"][3] - g["pose"][3] + math.pi) % (2 * math.pi) - math.pi) > 0.15
    )


def tune(jobs):
    world, out = Town(), []
    for row, lens, rough, free in jobs:
        try:
            if looks.night(row["key"]):
                out.append((row["key"], None))
                continue
            if rough is None:
                rough = looks.solve(world, row, tuple(lens))
            if rough and isinstance(rough[0], (list, tuple)):
                fits = [(refine(world, row, lens, r, True), r) for r in rough if r[0] >= max(ROUGH, rough[0][0] - 0.08)]
                fits = sorted(((mark(f), f) for f, r in fits if f and "pose" in f), key=lambda e: e[0])
                others = [m for m, f in fits[1:] if differs(f, fits[0][1])]
                got = (
                    fits[0][1] | {"rival": others[0] / fits[0][0] if others else 9.0, "rough": rough[0][0]}
                    if fits
                    else None
                )
            else:
                got = refine(world, row, lens, rough, free) if rough and rough[0] >= ROUGH else None
        except Exception as e:
            got = {"error": repr(e)[:120]}
        out.append((row["key"], got))
    return out


def make(jobs):
    world, out = Town(), []
    for wall, picks in jobs:
        best, why = None, []
        for row, lens, pose in picks:
            try:
                got, no = judge(row, lens, pose, wall, world)
            except Exception as e:
                got, no = None, "failed " + repr(e)[:80]
            if got and (best is None or got["score"] > best[0]["score"]):
                best = got, row
            if no:
                why.append(no)
        entry = None
        if best:
            entry = save(f"{wall['own']}_{wall['wall']}", best[0], wall, best[1]["credit"])
        out.append((wall["own"], wall["wall"], wall["street"], entry, why, best[1]["key"] if best else ""))
    return out


def shared(work, jobs, n=2):
    with ProcessPoolExecutor(n, mp_context=get_context("spawn")) as pool:
        yield from pool.map(work, [jobs[i : i + 24] for i in range(0, len(jobs), 24)])


def main():
    t = time.time()
    rows = {r["key"]: r for r in looks.shots()}
    keep = WORK / "fine.json"
    fine = json.loads(keep.read_text()) if keep.exists() else {}
    log = [
        p
        for f in sorted(WORK.glob("poses*.json"))
        for p in json.loads(f.read_text())
        if p["pose"] and p["pose"][0] >= ROUGH and p["key"] in rows and not rows[p["key"]]["snow"]
    ]
    lens = {p["key"]: full(LENSES[p["lens"]] if isinstance(p["lens"], str) else p["lens"]) for p in log}
    kept = WORK / "lens.json"
    glass = {k: v for k, v in (json.loads(kept.read_text()) if kept.exists() else {}).items()}
    by = {}
    for p in log:
        by.setdefault(p["seq"], []).append(p)
    new = [q for q in by if q not in glass and len(by[q]) >= 3]
    some = {p["key"]: q for q in new for p in sorted(by[q], key=lambda p: -p["pose"][0])[:16]}
    tried = {}
    for part in shared(tune, [(rows[p["key"]], lens[p["key"]], p["pose"], True) for p in log if p["key"] in some]):
        for key, got in part:
            if got and "bend" in got and got["true"] > 0.45:
                tried.setdefault(some[key], []).append(got["lens"])
    glass |= {q: np.median(v, 0).tolist() for q, v in tried.items() if len(v) >= 3}
    kept.write_text(json.dumps(glass))
    lens = {p["key"]: tuple(glass.get(p["seq"], lens[p["key"]])) for p in log}
    moved = {
        p["key"]
        for p in log
        if p["seq"] in glass and (p["lens"] != "gopro" or abs(glass[p["seq"]][0] / LENSES["gopro"][0] - 1) > 0.08)
    }
    todo = [
        (
            rows[p["key"]],
            lens[p["key"]],
            p["tries"] if "tries" in p else None if p["key"] in moved else p["pose"],
            False,
        )
        for p in log
        if p["key"] not in fine
    ]
    for part in shared(tune, todo):
        fine |= dict(part)
        keep.write_text(json.dumps(fine))
    good = {
        k: v
        for k, v in fine.items()
        if v
        and "pose" in v
        and v["px"] < (5 if "rival" in v else 6)
        and v["true"] > (0.75 if "rival" in v else 0.5)
        and v["back"] > 0.5
        and v.get("rival", 9) > 1.4
        and k in rows
        and k in lens
    }
    lens = {k: tuple(fine[k]["lens"]) if k in good else v for k, v in lens.items()}
    print(
        f"{len(log)} photos pass the outline, {len(good)} pass the roof line and the straight lines, {time.time() - t:.0f} s",
        flush=True,
    )
    marks = {o for m in json.loads((HERE / "page/models/index.json").read_text()) for o in m["own"]}
    spots = np.array([v["pose"][:2] for v in good.values()])
    keys, jobs = list(good), []
    for wall in walls(Town()):
        if wall["own"] in marks:
            continue
        near = np.where(np.linalg.norm(spots - (wall["a"] + wall["b"]) / 2, axis=1) < NEAR + wall["size"] / 2)[0]
        value = sorted(
            ((worth(wall, good[keys[i]]["pose"]) / (1 + good[keys[i]]["px"]), keys[i]) for i in near), reverse=True
        )[:6]
        picks = [(rows[k], lens[k], good[k]) for v, k in value if v > 0.02]
        if picks:
            jobs.append((wall, picks))
    jobs.sort(key=lambda j: (j[0]["street"] not in STREETS or j[0]["far"] > 25, np.linalg.norm(j[0]["a"] - [0, 300])))
    faces, bad, told, before = {}, {}, 0, set(OUT.glob("*.webp"))
    for part in shared(make, jobs):
        for own, _, street, entry, why, _ in part:
            if entry:
                faces.setdefault(str(own), []).append(entry | {"street": street})
            elif why:
                bad[why[0]] = bad.get(why[0], 0) + 1
        tmp = WORK / "faces.tmp"
        tmp.write_text(json.dumps(faces))
        os.replace(tmp, INDEX)
        n = sum(map(len, faces.values()))
        if n // 50 > told:
            told = n // 50
            print(f"{n} facades on {len(faces)} buildings, {time.time() - t:.0f} s", flush=True)
    for f in before - {OUT / f["file"] for v in faces.values() for f in v}:
        f.unlink()
    print(
        f"done: {sum(map(len, faces.values()))} facades on {len(faces)} buildings from {len(jobs)} walls with a photo; first reason for the rest {bad}; {time.time() - t:.0f} s",
        flush=True,
    )


if __name__ == "__main__":
    main()
