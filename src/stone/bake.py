"""Bakes the paving of Solarpunk: python bake.py <materials> <out>. Needs numpy, scipy, scikit-image, opencv and pillow."""

import json
import pathlib
import sys

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage.feature import peak_local_max
from skimage.segmentation import watershed

SIZE, SMALL = 1024, 512
source, out = map(pathlib.Path, sys.argv[1:3])
kinds = json.loads((pathlib.Path(__file__).parent / "kinds.json").read_text())
read = lambda kind, name: (
    np.asarray(
        Image.open(source / kind["from"] / f"{name}.jpg")
        .convert("RGB" if name in ("diff", "nor_gl") else "L")
        .resize((SIZE, SIZE), Image.LANCZOS),
        np.float32,
    )
    / 255
)
soft = lambda a, s: nd.gaussian_filter(a, (s, s, 0)[: a.ndim], mode="wrap")
linear = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
screen = lambda a: np.where(a <= 0.0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - 0.055)


def raised(kind, high, dark):
    """1 on the tops, 0 in the joints, whatever slope the scanned ground had."""
    s = kind["stone"]
    rel = high - soft(high, s * 0.6)
    rel = rel / (rel.std() + 1e-6) + 0.6 * (dark - soft(dark, s * 0.6)) / (dark.std() + 1e-6)
    if kind["joint"] == "rough":
        rel = -soft(read(kind, "rough"), 1.5)
    lo, hi = np.percentile(rel, [4, 60])
    return np.clip((rel - lo) / (hi - lo), 0, 1)


def joined(lab, top, least):
    """Neighbours without a joint between them are one stone."""
    wide, pairs, sums = lab.max() + 1, [], []
    for a, b, h in (
        (lab[1:], lab[:-1], np.minimum(top[1:], top[:-1])),
        (lab[:, 1:], lab[:, :-1], np.minimum(top[:, 1:], top[:, :-1])),
    ):
        edge = a != b
        pairs.append(np.minimum(a, b)[edge] * wide + np.maximum(a, b)[edge])
        sums.append(h[edge])
    names, back = np.unique(np.concatenate(pairs), return_inverse=True)
    mean = np.bincount(back, np.concatenate(sums)) / np.bincount(back)
    return [(int(n // wide), int(n % wide)) for n in names[(mean > least) & (np.bincount(back) > 12)]]


def domed(kind, whole, number):
    """Round tops over the outline of every stone, each leaning its own way."""
    pad, s = SIZE // 4, kind["stone"]
    inside = np.pad(whole, pad, mode="wrap")
    round_ = max(3.0, s * kind["round"])
    d = np.clip(nd.distance_transform_edt(inside) / round_, 0, 1)
    high = nd.gaussian_filter(np.sqrt(1 - (1 - d) ** 2), 1.2)[pad:-pad, pad:-pad]
    down, along = (np.roll(high, -1, a) - np.roll(high, 1, a) for a in (0, 1))
    tilt = np.random.default_rng(7).normal(0, kind["lean"], (64, 2))[number]
    return high, np.dstack([-along, -down]) * kind["deep"] / 2 + tilt * high[..., None]


def stones(kind, top):
    """A number for every stone, the same on both sides of the picture's edge, and the edges it crosses."""
    pad, s = SIZE // 4, kind["stone"]
    wide = np.pad(top, pad, mode="wrap")
    inside = nd.binary_opening(nd.gaussian_filter(wide, 1.5) > 0.5, iterations=2)
    deep = nd.gaussian_filter(nd.distance_transform_edt(inside), s * 0.05)
    peaks = peak_local_max(deep, min_distance=int(s * 0.3), labels=inside.astype(int), exclude_border=False)
    seeds = np.zeros(wide.shape, int)
    seeds[tuple(peaks.T)] = np.arange(1, len(peaks) + 1)
    lab = watershed(-deep, seeds)
    parent = np.arange(lab.max() + 1)
    pairs = joined(lab, nd.gaussian_filter(wide, 0.7), kind["join"])

    def root(k):
        while parent[k] != k:
            k = parent[k]
        return k

    for p, q in pairs:
        parent[root(p)] = root(q)
    crossing = [set(), set()]
    core = slice(pad, pad + SIZE)
    for axis in (0, 1):
        for shift in (0, SIZE):
            line = pad + shift
            a, b = (lab[line, core], lab[line - 1, core]) if axis == 0 else (lab[core, line], lab[core, line - 1])
            crossing[axis] |= {int(p) for p, q in zip(a, b) if p == q}
    mid = lab[core, core]
    for near, far in (
        (lab[core, :pad], lab[core, SIZE : SIZE + pad]),
        (lab[core, pad : 2 * pad], lab[core, pad + SIZE :]),
        (lab[:pad, core], lab[SIZE : SIZE + pad, core]),
        (lab[pad : 2 * pad, core], lab[pad + SIZE :, core]),
    ):
        pairs, count = np.unique(np.stack([near.ravel(), far.ravel()]), axis=1, return_counts=True)
        for (p, q), n in zip(pairs.T, count):
            if n > 0.3 * min((near == p).sum(), (far == q).sum()):
                parent[root(p)] = root(q)
    roots = np.array([root(k) for k in range(len(parent))])
    over = [{int(roots[k]) for k in c} for c in crossing]
    names = np.unique(roots[mid])
    order = np.random.default_rng(3).permutation(len(names)) % 63 + 1
    number, sides = np.zeros(len(parent), np.uint8), np.zeros(len(parent), np.uint8)
    number[names] = order
    sides[names] = [128 * (n in over[0]) + 64 * (n in over[1]) for n in names]
    whole = nd.binary_closing(inside, iterations=3)[core, core] & (nd.gaussian_filter(wide, 1.5)[core, core] > 0.3)
    whole = nd.binary_fill_holes(whole)
    same = roots[mid]
    gap = np.zeros_like(whole)
    for axis in (0, 1):
        gap |= same != np.roll(same, 1, axis)
    whole &= ~nd.binary_dilation(gap, iterations=2)
    inner = [n for n in names if n not in over[0] and n not in over[1]]
    rects = [
        cv2.minAreaRect(np.argwhere(whole & (same == n)).astype(np.float32))[1]
        for n in inner
        if (whole & (same == n)).sum() > 60
    ]
    long = np.sort([max(r) for r in rects] or [SIZE]) * kind["wide"] / SIZE
    return number[same], sides[same], len(names), whole, [round(float(np.quantile(long, q)), 3) for q in (0.5, 0.95)]


colour, form, parts, lengths = [], [], [], {}
for kind in kinds:
    base, up, high, dark = linear(read(kind, "diff")), read(kind, "nor_gl"), read(kind, "disp"), read(kind, "ao")
    top = raised(kind, high, dark)
    number, sides, many, whole, long = stones(kind, top)
    lengths[kind["name"]] = long
    high_, lean = domed(kind, whole, number)
    grey = base.mean(-1, keepdims=True)
    base = base * (soft(grey, 400) / soft(grey, SIZE / 9)) ** 0.7
    stone = (base * top[..., None]).sum((0, 1)) / top.sum()
    base = np.exp((1 - kind["even"]) * np.log(np.clip(base / stone, 0.05, 8)))
    base = base / ((base * top[..., None]).sum((0, 1)) / top.sum()) * np.array(kind["tone"])
    colour.append(np.clip(screen(base), 0, 1))
    fine = (up[..., :2] - up[..., :2].mean((0, 1))) * [2, -2] * kind["relief"]
    n = np.dstack([fine + lean, np.ones(fine.shape[:2])])
    n = n / np.linalg.norm(n, axis=-1, keepdims=True)
    form.append(np.clip(np.dstack([n[..., :2] / 2 + 0.5, high_ * 0.8 + top * 0.2]), 0, 1))
    step = SIZE // SMALL
    parts.append(np.dstack([number, sides, np.zeros_like(number)])[step // 2 :: step, step // 2 :: step])
    print(
        kind["name"],
        many,
        "stones, joints",
        round(float((top < 0.35).mean()), 2),
        "median and long stones in metres",
        long,
    )
out.mkdir(parents=True, exist_ok=True)
strip = lambda pages: Image.fromarray((np.concatenate(pages) * 255 + 0.5).astype(np.uint8))
strip(colour).save(out / "color.webp", quality=74, method=6)
strip(form).save(out / "form.webp", quality=74, method=6)
Image.fromarray(np.concatenate(parts)).save(out / "parts.webp", lossless=True, method=6)
(pathlib.Path(__file__).parent / "lengths.json").write_text(json.dumps(lengths) + "\n")
rng = np.random.default_rng(1).integers(60, 255, (256, 3))
rows = [
    np.concatenate(
        [
            (np.array(c) * 255).astype(np.uint8)[::2, ::2],
            (np.repeat(np.clip((f[..., :1] - 0.5) * 1.1 - (f[..., 1:2] - 0.5) * 1.1 + 0.5, 0, 1), 3, 2) * 255).astype(
                np.uint8
            )[::2, ::2],
            (rng[p[..., 0]] * (0.25 + 0.75 * f[::2, ::2, 2:])).astype(np.uint8),
        ],
        1,
    )
    for c, f, p in zip(colour, form, parts)
]
Image.fromarray(
    np.concatenate([np.concatenate(rows[:4]), np.concatenate(rows[4:] + [np.zeros_like(rows[0])])], 1)
).resize((1536, 1024), Image.LANCZOS).save(out / "look.png")
print({f.name: round(f.stat().st_size / 1e6, 2) for f in out.glob("*.webp")})
