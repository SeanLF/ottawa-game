"""Children's chalk for the city of tomorrow: the old game's drawings (source/unreal/export/chalk.json) as one atlas, and the places where children draw.

sh py.sh chalk.py <out folder>   writes chalk-N.webp and chalk-N.json; N is VERSION, because a page may be reading the old one.
"""

import json, pathlib, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

HERE = pathlib.Path(__file__).resolve().parent
OLD = HERE.parent / "source/unreal/export"
sys.path.insert(0, str(OLD))
import chalk  # noqa: E402

MORE = HERE / "chalk-more.json"
VERSION, PER, EDGE = 6, 164, 6
SNOW = HERE / "chalk-snow.json"
COLD = 100


def packed(sizes, wide):
    """Each drawing at the lowest free corner, the largest first."""
    at = {}
    for name, (w, h) in sorted(sizes.items(), key=lambda s: (-s[1][1], -s[1][0], s[0])):
        laid = [(*at[n], *sizes[n]) for n in at]
        spots = [
            (y, x)
            for y in {0} | {b + d for _, b, _, d in laid}
            for x in {0} | {a + c for a, _, c, _ in laid}
            if x + w <= wide and all(x >= a + c or a >= x + w or y >= b + d or b >= y + h for a, b, c, d in laid)
        ]
        y, x = min(spots)
        at[name] = (x, y)
    return at, max(at[n][1] + sizes[n][1] for n in at)


HALF = {"dragon": 0.5, "tram": 0.4, "rainbow": 0.45, "house": 0.45, "cat": 0.6, "family": 0.45}
STICKS = [("pink", "blue"), ("yellow",), ("green", "pink", "white"), ("orange", "yellow")]


def halved(told, share):
    """A drawing somebody was called away from: its first outlines, nothing filled in."""
    lines = [s for s in told["strokes"] if s[1] != "fill"]
    return {"metres": told["metres"], "strokes": lines[: max(2, round(len(lines) * share))]}


def sticks(colours, dice, size=(0.3, 0.2), per=PER * 2, fine=4):
    """Fat pieces of pavement chalk as they lie on the ground, seen from above, with their shadow and crumbs."""
    wide, high = (round(v * per) * fine for v in size)
    light, cover = np.full((high, wide, 3), 0.95, "f4"), np.zeros((high, wide), "f4")
    Y, X = np.mgrid[0:high, 0:wide] / (per * fine)
    for k, name in enumerate(colours):
        x, y = size[0] * (k + 0.5) / len(colours) + dice.normal(0, 0.008), size[1] / 2 + dice.normal(0, 0.02)
        a, long, r = dice.uniform(0.6, 2.5), dice.uniform(0.028, 0.045), 0.0125
        hue = np.array([int(chalk.STICKS[name][i : i + 2], 16) / 255 for i in (1, 3, 5)], "f4")
        for off, dark in ((0.007, True), (0, False)):
            along, across = (
                (X - x - off) * np.cos(a) + (Y - y - off) * np.sin(a),
                (Y - y - off) * np.cos(a) - (X - x - off) * np.sin(a),
            )
            d = np.maximum(np.abs(along) - long, np.abs(across) - r)
            if dark:
                put, colour = np.clip(-d / 0.004 + 0.6, 0, 1) * 0.55, np.full((high, wide, 3), 0.12, "f4")
            else:
                put, colour = (
                    np.clip(-d / 0.0012, 0, 1),
                    hue * (0.62 + 0.42 * np.sqrt(np.clip(1 - (across / r + 0.25) ** 2, 0, 1)))[..., None]
                    + 0.12 * (np.abs(along) > long - 0.004)[..., None],
                )
            light += (colour - light) * (put / np.maximum(put + cover * (1 - put), 1e-3))[..., None]
            cover = put + cover * (1 - put)
        for _ in range(9):
            cx, cy, cr = x + dice.normal(0, 0.03), y + dice.normal(0, 0.03), dice.uniform(0.001, 0.003)
            put = (np.hypot(X - cx, Y - cy) < cr) * 0.9
            light = np.where((put > cover)[..., None], hue, light)
            cover = np.maximum(cover, put)
    small = lambda m: m.reshape(high // fine, fine, wide // fine, fine, -1).mean((1, 3))
    c = small(cover)
    return np.concatenate([np.clip(small(light * cover[..., None]) / np.maximum(c, 1e-3), 0, 1), c], 2)[::1]


PRESSED = ["heart", "sun", "fish", "snail", "whale", "cat", "zoe", "milo", "butterfly", "bird"]


def pressed(name, told, size=1.25):
    """The same drawings with a mitten in the snow: how deep the snow is pushed down, from 0 to 1. Outlines only; a `press` is an area lain or stepped flat, and grey instead of white, so that the page shades only its edge."""
    metres = [round(v * size, 3) for v in told["metres"]]
    wide, high = (round(v * COLD) for v in metres)
    fine = 4
    dice = np.random.default_rng(list(name.encode()))
    image, area = (Image.new("L", (wide * fine, high * fine)) for _ in range(2))
    pen = ImageDraw.Draw(image)
    spots = lambda p: [(x * COLD * fine, (metres[1] - y) * COLD * fine) for x, y in p]
    for _, kind, points in told["strokes"]:
        points = np.array(points, float) * size
        if kind == "fill":
            continue
        if kind == "press":
            ring = spots(chalk.smooth(np.concatenate([points, points[:1]]), 60))
            pen.polygon(ring, fill=235)
            ImageDraw.Draw(area).polygon(ring, fill=255)
            continue
        path = chalk.shaken(chalk.path_of(kind, points), dice)
        r = 0.026 * COLD * fine
        for x, y in spots(path):
            pen.ellipse((x - r, y - r, x + r, y + r), fill=255)
    deep = (
        gaussian_filter(np.asarray(image, "f4") / 255, 0.009 * COLD * fine).reshape(high, fine, wide, fine).mean((1, 3))
    )
    crumbs = chalk.clouds(dice, deep.shape, (0.03 * COLD,) * 2)
    flat = (
        gaussian_filter(np.asarray(area, "f4") / 255, 0.02 * COLD * fine).reshape(high, fine, wide, fine).mean((1, 3))
    )
    shade = np.repeat((0.95 - 0.6 * flat)[..., None], 3, 2)
    return metres, np.concatenate([shade, (deep * (0.92 + 0.08 * crumbs)).clip(0, 1)[..., None]], 2)


def glow(size=(1.6, 1.6), per=40):
    """The pool of light round an ice lantern."""
    n = round(size[0] * per)
    y, x = (np.mgrid[0:n, 0:n] + 0.5) / n * 2 - 1
    far = np.hypot(x, y)
    return list(size), np.concatenate(
        [np.full((n, n, 3), 0.95, "f4"), (np.clip(1 - far, 0, 1) ** 2.2)[..., None].astype("f4")], 2
    )


def bar_tulip(k, put):
    stem = [(-0.035, -1.35), (0.035, -1.35), (0.035, 0.75), (-0.035, 0.75)]
    put(stem, "#3c8f4a")
    for m in (-1, 1):
        put(
            chalk.smooth([(0, -1.2), (m * 0.17, -0.75), (m * 0.15, -0.1), (m * 0.06, -0.55), (0, -1.2)], 40),
            "#3c8f4a" if m > 0 else "#5aa953",
        )
    colour = ("#e2452f", "#f2b21c", "#d8447f", "#f07a23", "#7d4aa8")[k % 5]
    put(
        chalk.smooth(
            [
                (0, 0.6),
                (-0.2, 0.8),
                (-0.19, 1.1),
                (-0.16, 1.4),
                (-0.07, 1.18),
                (0, 1.42),
                (0.07, 1.18),
                (0.16, 1.4),
                (0.19, 1.1),
                (0.2, 0.8),
                (0, 0.6),
            ],
            80,
        ),
        colour,
    )


def bar_fish(k, put):
    colour, light = (("#1f7fa8", "#8fd0dd"), ("#f07a23", "#ffd08a"), ("#1d9a8a", "#a6e3cf"))[k % 3]
    put(
        chalk.smooth(
            [(0, 1.4), (-0.17, 0.95), (-0.19, 0.2), (-0.07, -0.85), (0.07, -0.85), (0.19, 0.2), (0.17, 0.95), (0, 1.4)],
            80,
        ),
        colour,
    )
    put([(0, -0.72), (-0.2, -1.4), (0, -1.22), (0.2, -1.4)], colour)
    for y in (0.62, 0.3, -0.02, -0.34):
        put(chalk.smooth([(-0.12, y), (0, y - 0.1), (0.12, y), (0, y - 0.03), (-0.12, y)], 30), light)
    put(chalk.smooth([(0.03, 1.0), (0.1, 1.04), (0.1, 0.94), (0.03, 0.94), (0.03, 1.0)], 20), "#fbf9f3")


def bar_pencil(k, put):
    colour = ("#e2452f", "#f2b21c", "#2f7fd0", "#3c9f55", "#f07a23", "#7d4aa8", "#1d9a8a")[k % 7]
    put([(-0.16, -1.15), (0.16, -1.15), (0.16, 0.95), (-0.16, 0.95)], colour)
    put([(-0.16, 0.95), (0.16, 0.95), (0.05, 1.28), (-0.05, 1.28)], "#ecc48e")
    put([(-0.05, 1.28), (0.05, 1.28), (0, 1.42)], colour)
    put([(-0.16, -1.25), (0.16, -1.25), (0.16, -1.13), (-0.16, -1.13)], "#cfd6da")
    put([(-0.16, -1.42), (0.16, -1.42), (0.16, -1.25), (-0.16, -1.25)], "#e78aa4")
    put([(-0.03, -1.1), (0.02, -1.1), (0.02, 0.92), (-0.03, 0.92)], "#fbf9f3")


BARS = {"tulips": bar_tulip, "fish": bar_fish, "pencils": bar_pencil}


def crossing(name, metres=(4.6, 3.0), per=90, fine=4):
    """A crossing whose bars are things: paint that many feet have worn."""
    wide, high = (round(v * per) for v in metres)
    image = Image.new("RGBA", (wide * fine, high * fine))
    pen = ImageDraw.Draw(image)
    dice = np.random.default_rng(list(name.encode()))
    many = 9
    for k in range(many):
        x, flip = metres[0] * (k + 0.5) / many, 1 - 2 * (k % 2)
        put = lambda shape, colour: pen.polygon(
            [
                ((x + a * flip) * per * fine, (metres[1] / 2 - b * flip) * per * fine)
                for a, b in np.asarray(shape, float)
            ],
            fill=colour,
        )
        BARS[name](k, put)
    p = np.asarray(image, "f4").reshape(high, fine, wide, fine, 4) / 255
    a = p[..., 3:].mean((1, 3))
    colour = (p[..., :3] * p[..., 3:]).mean((1, 3)) / np.maximum(a, 1e-3)
    worn = chalk.clouds(dice, (high, wide), (0.25 * per,) * 2)
    grit = chalk.clouds(dice, (high, wide), (0.018 * per,) * 2)
    return list(metres), np.concatenate(
        [
            np.where(a > 0.01, colour, 0.95),
            a * np.clip(0.93 - 0.10 * worn - 0.28 * (grit > 1.1 - 0.35 * worn), 0.15, 1)[..., None],
        ],
        2,
    ).astype("f4")


def main(out):
    """The atlas: whole drawings, a few left half done, scribbles, and the chalk itself."""
    out = pathlib.Path(out)
    out.mkdir(parents=True, exist_ok=True)
    more = json.loads(MORE.read_text())
    drawn = {n.removeprefix("chalk_"): d for n, d in (chalk.DRAWINGS | more).items()}
    drawn |= {f"half-{n}": halved(drawn[n], share) for n, share in HALF.items()}
    sort = lambda n: (
        "game"
        if n == "hopscotch"
        else next(
            (k for k in ("half", "scribble", "stick", "snow", "trace", "glow", "paint") if n.startswith(k)), "whole"
        )
    )
    pictures = {}
    for name, d in drawn.items():
        chalk.DRAWINGS[name] = d
        m = chalk.chalked(name, {"chalk": name, "metres": d["metres"]}, None, PER)
        pictures[name] = (d["metres"], np.concatenate([m["colour"], m["alpha"]], 2))
    for k, colours in enumerate(STICKS):
        pictures[f"stick-{k}"] = ([0.3, 0.2], sticks(colours, np.random.default_rng(k)))
    cold = {f"snow-{n}": drawn[n] for n in PRESSED} | {
        n if n.startswith("trace") else f"snow-{n}": d for n, d in json.loads(SNOW.read_text()).items()
    }
    for name, d in cold.items():
        pictures[name] = pressed(name, d, 1.25 if name.removeprefix("snow-") in PRESSED else 1)
    pictures["glow"] = glow()
    for name in BARS:
        pictures[f"paint-{name}"] = crossing(name)
    sizes = {n: (p.shape[1] + 2 * EDGE, p.shape[0] + 2 * EDGE) for n, (_, p) in pictures.items()}
    wide = 2048
    at, high = packed(sizes, wide)
    tall = -(-high // 64) * 64
    sheet = np.zeros((tall, wide, 4), "f4")
    sheet[..., :3] = 0.95
    rows = []
    for name, (metres, p) in pictures.items():
        (x, y), (w, h) = at[name], sizes[name]
        sheet[y + EDGE : y + h - EDGE, x + EDGE : x + w - EDGE] = p
        rows.append(
            {
                "id": name,
                "sort": sort(name),
                "metres": metres,
                "at": [
                    round(v, 5)
                    for v in (
                        (x + EDGE) / wide,
                        1 - (y + h - EDGE) / tall,
                        (w - 2 * EDGE) / wide,
                        (h - 2 * EDGE) / tall,
                    )
                ],
            }
        )
    sheet[..., :3][sheet[..., 3] < 0.004] = 0.95
    name = f"drawn-chalk-{VERSION}"
    Image.fromarray((sheet.clip(0, 1) * 255).round().astype("u1"), "RGBA").save(
        out / f"{name}.webp", quality=70, alpha_quality=70, method=6, exact=True
    )
    (out / f"{name}.json").write_text(json.dumps(rows))
    print(len(rows), "drawings", (wide, tall), "used to", high, f"{(out / f'{name}.webp').stat().st_size / 1e3:.0f} KB")


main(sys.argv[1])
