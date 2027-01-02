import math
import pathlib
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from scipy import ndimage

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[3]
OUT = ROOT / "public/trees"
SIDE = 1024
TWIG = (74, 62, 40, 255)
SHADE = (8, 22, 6, 0)
SIZES = {"sprig": 384, "bunch": 192}
TREES = {
    "maple": {
        "raw": "src/place/nature/plants/raw/maple.webp",
        "leaf": 0.2,
        "step": 0.052,
        "turn": 1.05,
        "boxes": [
            [37, 20, 285, 280, 128, 275],
            [338, 20, 545, 275, 447, 272],
            [40, 295, 268, 590, 168, 588],
            [358, 295, 545, 585, 427, 580],
        ],
    },
    "elm": {
        "raw": "src/place/nature/plants/raw/elm.webp",
        "leaf": 0.17,
        "step": 0.046,
        "turn": 0.95,
        "boxes": [[454, 22, 588, 250, 526, 249], [268, 32, 401, 238, 345, 237]],
    },
    "locust": {
        "raw": "node_modules/@dgreenheck/ez-tree/src/lib/assets/leaves/ash_color.png",
        "leaf": 0.115,
        "step": 0.0225,
        "turn": 1.1,
        "boxes": [[157.5, 55, 180.5, 102.5, 166, 102], [447, 208, 464.5, 243, 447.5, 243]],
    },
}
TREE = sys.argv[1]
RAW, LEAF, STEP, TURN, BOXES = TREES[TREE].values()
SIDES = [
    (0.9, 1, 0.36),
    (0.84, -1, 0.4),
    (0.7, 1, 0.42),
    (0.62, -1, 0.42),
    (0.47, 1, 0.38),
    (0.4, -1, 0.36),
    (0.27, 1, 0.24),
    (0.22, -1, 0.24),
]
chance = random.Random(5)


def fit(p):
    x, y = p
    return 0.5 + (x - 0.5) * 0.84 + 0.05 * math.sin(y * 3.3) - 0.03, y if y == 1 else 0.1 + y * 0.84


def brighter(picture, by):
    return Image.merge(
        "RGBA", (*ImageEnhance.Brightness(picture.convert("RGB")).enhance(by).split(), picture.getchannel("A"))
    )


def laid(under, piece, at, blur, dark):
    full = Image.new("RGBA", under.size)
    full.paste(piece, at)
    shade = Image.new("RGBA", under.size, SHADE)
    shade.putalpha(full.getchannel("A").filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * dark)))
    keep = under.getchannel("A")
    under = Image.alpha_composite(under, shade)
    under.putalpha(keep)
    return Image.alpha_composite(under, full)


def spray():
    raw = Image.open(ROOT / RAW).convert("RGBA")
    k = raw.width / 600
    out = Image.new("RGBA", (SIDE, SIDE))
    pen = ImageDraw.Draw(out)
    ways = [((0.5, 1), (0.5, 0.08))] + [((0.5, y), (0.5 + s * n, y - 0.6 * n)) for y, s, n in SIDES]
    twigs = [(fit(a), fit(b)) for a, b in ways]
    for a, b in twigs:
        pen.line([tuple(v * SIDE for v in a), tuple(v * SIDE for v in b)], fill=TWIG, width=9 if a[0] == b[0] else 6)
    spots = []
    for a, b in twigs:
        many = max(2, round(math.dist(a, b) / STEP))
        way = math.atan2(b[0] - a[0], a[1] - b[1])
        for i in range(1, many + 1):
            t = i / many
            turn = way + ((i % 2) * 2 - 1) * (TURN - 0.75 * (i == many)) + chance.uniform(-0.5, 0.5)
            spots.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, turn))
    chance.shuffle(spots)
    for q, (x, y, turn) in enumerate(spots):
        x0, y0, x1, y1, sx, sy = [v * k for v in chance.choice(BOXES)]
        leaf = raw.crop((int(x0), int(y0), int(x1), int(y1)))
        size = LEAF * SIDE * chance.uniform(0.5, 1.12) / max(leaf.size)
        w, h = [max(1, int(v * size)) for v in leaf.size]
        pad = Image.new("RGBA", (4 * h, 4 * h))
        pad.paste(
            leaf.resize((w, h), Image.Resampling.LANCZOS),
            (int(2 * h - (sx - x0) * size), int(2 * h - (sy - y0) * size)),
        )
        pad = pad.rotate(-math.degrees(turn), Image.Resampling.BICUBIC)
        pad = brighter(pad, 0.62 + 0.42 * q / len(spots) + chance.uniform(-0.08, 0.08))
        out = laid(out, pad, (int(x * SIDE - 2 * h), int(y * SIDE - 2 * h)), 10, 0.45)
    return out


def bough(one):
    out = Image.new("RGBA", (SIDE, SIDE))
    for q in range(9):
        ring, turn = (0.2 + 0.05 * (q % 2), q * 60) if q < 6 else (0.08, q * 120 + 20)
        way = math.radians(turn + chance.uniform(-12, 12))
        side = int(400 * chance.uniform(0.7, 1.25))
        g = one.resize((side, side), Image.Resampling.LANCZOS)
        g = brighter(g.rotate(-math.degrees(way), Image.Resampling.BICUBIC, expand=True), 0.6 + 0.5 * q / 8)
        r = SIDE * (ring + 0.06)
        at = (int(SIDE / 2 + math.sin(way) * r - g.width / 2), int(SIDE / 2 - math.cos(way) * r - g.height / 2))
        out = laid(out, g, at, 14, 0.6)
    return out


def save(picture, name):
    side = SIZES[name]
    a = np.asarray(picture.resize((side, side), Image.Resampling.LANCZOS)).copy()
    near = ndimage.distance_transform_edt(a[..., 3] <= 100, return_distances=False, return_indices=True)
    a[..., :3] = a[..., :3][tuple(near)]
    Image.fromarray(a).save(OUT / f"{name}-{TREE}.webp", quality=90, alpha_quality=100, exact=True, method=6)


one = spray()
save(one, "sprig")
save(bough(one), "bunch")
