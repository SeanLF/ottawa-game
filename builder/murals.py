"""The neighbours' murals for the city of tomorrow: the old game's paintings (source/unreal/export/murals.py) and two new ones, each composed for three shapes of wall, as one atlas.

sh py.sh murals.py <out folder>   writes drawn-murals-N.webp and .json; N is VERSION, because a page may be reading the old one.
"""

import json, pathlib, sys, types
import numpy as np, shapely
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "source/unreal/export"))
for name, holds in {
    "blind_walls": {},
    "blocks": {},
    "ground": {"CELL": 0, "NORTH": 0, "WEST": 0, "ROOT": HERE},
    "house_walls": {"right_of": None},
}.items():
    sys.modules[name] = types.ModuleType(name)
    vars(sys.modules[name]).update(holds)
import murals as old  # noqa: E402
from canvas import Canvas, normals, oval, ribbon, smooth, turned  # noqa: E402

INK, FOAM, OCHRE, EMBER, TEAL, DEEP, PINK, LEAF, MOSS = (
    "#12262c",
    "#eadfc3",
    "#c8982f",
    "#d2562b",
    "#2b7a7d",
    "#153f49",
    "#c9607a",
    "#3f6a3c",
    "#6f8f45",
)
VERSION, HIGH, SHAPES = 1, 9.0, {"tall": 0.62, "square": 0.88, "wide": 1.25}


def leaf(canvas, foot, tip, bend, thick, colour):
    foot, tip = np.array(foot, float), np.array(tip, float)
    mid = (foot + tip) / 2 + np.array([bend, 0])
    path = smooth([foot, mid, tip], 50)
    reach = np.sin(np.linspace(0.12, np.pi, 50)) ** 0.7 * thick
    canvas.lay(ribbon(path, reach + 0.035), INK)
    canvas.lay(ribbon(path, reach), colour)
    canvas.line(path[4:-6], 0.05 * thick + 0.012, FOAM if colour == LEAF else LEAF)


def tulip(canvas, at, size, lean, colours):
    """One flower as a cup of five petals, the lighter ones in front."""
    back, front, lip = colours
    put = lambda shape, colour: canvas.lay(turned(shape, lean, at, size), colour)
    outer = smooth(
        [
            (-0.05, -0.02),
            (-0.62, 0.35),
            (-0.6, 1.05),
            (-0.42, 1.42),
            (-0.2, 1.05),
            (0, 1.5),
            (0.2, 1.05),
            (0.42, 1.42),
            (0.6, 1.05),
            (0.62, 0.35),
            (0.05, -0.02),
        ],
        120,
    )
    canvas.lay(shapely.make_valid(shapely.Polygon(turned(outer, lean, at, size))).buffer(0.045), INK)
    put(outer, back)
    for side in (-1, 1):
        put(
            smooth([(0, 0), (side * 0.6, 0.38), (side * 0.57, 1.0), (side * 0.4, 1.36), (side * 0.2, 0.9), (0, 0)], 60),
            front,
        )
    middle = smooth([(0, 0), (-0.36, 0.42), (-0.28, 0.95), (0, 1.28), (0.28, 0.95), (0.36, 0.42), (0, 0)], 70)
    put(middle, lip)
    for x in (-0.14, 0, 0.14):
        canvas.line(
            turned(smooth([(x * 0.5, 0.18), (x * 1.3, 0.6), (x, 1.02)], 16), lean, at, size), 0.022 * size, front
        )


def tulips(canvas, dice):
    """May: a million tulips, the river behind them and the hills across it."""
    wide, high = canvas.metres
    x = np.linspace(-0.1, wide + 0.1, 70)
    for share, colour in ((0.8, "#f0c983"), (0.66, "#ecb068")):
        canvas.lay([*np.stack([x, share * high + 0.1 * np.sin(x * 1.1)], 1), (wide + 1, -1), (-1, -1)], colour)
    sun = np.array([0.68 * wide, 0.74 * high])
    for size, colour in ((0.46, "#f4d9a0"), (0.36, FOAM), (0.27, EMBER)):
        canvas.lay(oval(sun, size * wide, size * wide), colour)
    for share, lift, colour in ((0.58, 0.05, "#7a8f8a"), (0.52, 0.035, "#4f7370")):
        canvas.lay(
            [
                *np.stack([x, high * (share + lift * np.sin(x * 0.9 + share * 20) + 0.02 * np.sin(x * 2.3))], 1),
                (wide + 1, -1),
                (-1, -1),
            ],
            colour,
        )
    canvas.lay([(-1, 0.47 * high), (wide + 1, 0.47 * high), (wide + 1, -1), (-1, -1)], TEAL)
    for k in range(9):
        y = (0.455 - 0.022 * k) * high
        left = dice.uniform(0, 0.8) * wide
        path = smooth([(left, y), (left + 0.14 * wide, y + 0.05), (left + 0.3 * wide, y)], 30)
        canvas.line(path, np.sin(np.linspace(0.1, 3.04, 30)) * 0.05 + 0.004, FOAM if k % 3 == 0 else "#5fa69c")
    canvas.lay([*np.stack([x, high * 0.24 + 0.12 * np.sin(x * 1.7)], 1), (wide + 1, -1), (-1, -1)], LEAF)
    sets = [
        (EMBER, "#e8773f", "#f3a15c"),
        ("#93344f", PINK, "#e08f9f"),
        ("#c9a13a", "#ecc75a", FOAM),
        ("#4a2c58", "#7a4a86", "#a578ad"),
        ("#c7b68c", FOAM, "#fbf5e2"),
    ]
    for row, (low, tall, size, many) in enumerate(((0.12, 0.42, 0.085, 7), (-0.02, 0.3, 0.12, 5))):
        spots = (np.arange(many) + 0.5) / many * wide * 1.04 - 0.02 * wide + dice.normal(0, 0.012 * wide, many)
        for k, at in enumerate(spots):
            top = high * (low + tall * dice.uniform(0.72, 1.05))
            scale = size * min(wide, 0.9 * high) * dice.uniform(0.95, 1.12)
            lean = dice.uniform(-9, 9)
            stem = smooth([(at + dice.normal(0, 0.1), -0.3), (at + 0.06 * lean / 9, top * 0.5), (at, top)], 50)
            for side in (-1, 1):
                leaf(
                    canvas,
                    (at, high * (low - 0.12)),
                    (at + side * scale * dice.uniform(1.0, 1.5), top * dice.uniform(0.62, 0.9)),
                    side * scale * 0.75,
                    scale * 0.24,
                    (LEAF, MOSS)[(k + (side > 0)) % 2],
                )
            canvas.lay(ribbon(stem, 0.075 * scale + 0.035), INK)
            canvas.lay(ribbon(stem, 0.075 * scale), MOSS)
            tulip(canvas, stem[-1], scale, lean, sets[(k * 2 + row) % len(sets)])


def heron(canvas, dice):
    """She stands in the shallows below the falls every summer morning, and nobody has ever seen her miss."""
    wide, high = canvas.metres
    unit = min(wide / 6.2, high / 8.2)
    middle = np.array([0.47 * wide, 0.0])
    x = np.linspace(-0.1, wide + 0.1, 70)
    canvas.lay(oval((0.58 * wide, 0.63 * high), 5.2 * unit, 5.2 * unit), "#e8b765")
    canvas.lay(oval((0.58 * wide, 0.63 * high), 4.5 * unit, 4.5 * unit), "#f0cf8c")
    for share, colour in ((0.33, "#8fb3a6"), (0.27, "#5fa69c"), (0.19, TEAL), (0.1, DEEP)):
        canvas.lay(
            [*np.stack([x, share * high + 0.07 * np.sin(x * 2 + share * 30)], 1), (wide + 1, -1), (-1, -1)], colour
        )
    put = lambda shape, colour, edge=0.05: (
        canvas.lay(shapely.make_valid(shapely.Polygon(np.array(shape) * unit + middle)).buffer(edge * unit), INK)
        if edge
        else None,
        canvas.lay(np.array(shape) * unit + middle, colour),
    )
    water = 0.21 * high / unit
    for k, reach in enumerate((2.6, 1.9, 1.2)):
        canvas.lay(oval(middle + (0.1 * unit, water * unit), reach * unit, reach * 0.24 * unit), (FOAM, TEAL)[k % 2])
    for hip, knee, foot in (
        ((0.15, 3.35), (0.32, 2.35), (0.18, water - 0.05)),
        ((-0.15, 3.4), (-0.42, 2.5), (-0.1, water)),
    ):
        canvas.line(np.array([hip, knee, foot]) * unit + middle, 0.15 * unit, INK)
        canvas.line(np.array([hip, knee, foot]) * unit + middle, 0.075 * unit, OCHRE)
    neck = (
        smooth([(0.75, 4.35), (1.15, 4.95), (0.72, 5.5), (0.42, 6.0), (0.72, 6.62), (1.05, 6.75)], 90) * unit + middle
    )
    thick = np.linspace(0.36, 0.17, 90) * unit
    canvas.lay(ribbon(neck, thick + 0.05 * unit), INK)
    canvas.lay(ribbon(neck, thick), "#a9b9bd")
    canvas.lay(ribbon(neck, thick * -0.1, thick), FOAM)
    for k in range(8, 70, 9):
        canvas.lay(oval(neck[k] - normals(neck)[k] * thick[k] * 0.55, 0.05 * unit, 0.16 * unit, 20), INK)
    put(
        smooth(
            [
                (0.98, 4.7),
                (0.95, 3.75),
                (0.35, 3.15),
                (-0.55, 3.05),
                (-1.55, 2.5),
                (-2.15, 2.35),
                (-1.75, 3.0),
                (-1.05, 3.95),
                (-0.1, 4.75),
                (0.6, 5.0),
                (0.98, 4.7),
            ],
            140,
        ),
        "#5d7f8e",
    )
    for k in range(5):
        put(
            smooth(
                [
                    (0.35 - 0.24 * k, 4.62 - 0.22 * k),
                    (-0.35 - 0.24 * k, 4.05 - 0.24 * k),
                    (-1.35 - 0.16 * k, 2.95 - 0.1 * k),
                    (-0.75 - 0.18 * k, 3.35 - 0.12 * k),
                    (0.25 - 0.2 * k, 3.95 - 0.16 * k),
                    (0.35 - 0.24 * k, 4.62 - 0.22 * k),
                ],
                60,
            ),
            ("#7f9da8", "#486a7a", "#a9b9bd", "#34505e", "#7f9da8")[k],
            0.03,
        )
    for k in range(5):
        canvas.line(
            smooth([(0.8, 4.35 - 0.1 * k), (0.95 - 0.08 * k, 3.7 - 0.12 * k), (0.8 - 0.12 * k, 3.1 - 0.08 * k)], 20)
            * unit
            + middle,
            0.045 * unit,
            FOAM,
        )
    put(smooth([(0.78, 6.6), (0.95, 6.98), (1.35, 7.0), (1.62, 6.82), (1.5, 6.6), (1.1, 6.5), (0.78, 6.6)], 60), FOAM)
    put([(1.52, 6.88), (2.95, 6.52), (1.5, 6.6)], OCHRE, 0.04)
    canvas.lay(
        np.array(
            smooth([(1.45, 6.93), (1.1, 6.98), (0.6, 6.85), (0.0, 6.45), (0.55, 6.72), (1.1, 6.82), (1.45, 6.93)], 60)
        )
        * unit
        + middle,
        INK,
    )
    canvas.lay(oval(np.array([1.36, 6.78]) * unit + middle, 0.13 * unit, 0.13 * unit), "#e8b765")
    canvas.lay(oval(np.array([1.37, 6.78]) * unit + middle, 0.065 * unit, 0.065 * unit), INK)
    for k in range(26):
        side = k % 2
        foot = np.array([(dice.uniform(-0.02, 0.2) if side else dice.uniform(0.8, 1.02)) * wide, -0.2])
        tall = high * dice.uniform(0.3, 0.68)
        tip = foot + (dice.normal(0, 0.05) * wide, tall)
        path = smooth([foot, (foot + tip) / 2 + (dice.normal(0, 0.08), 0), tip], 40)
        canvas.lay(ribbon(path, np.linspace(0.09, 0.015, 40) * unit + 0.01), (LEAF, MOSS, "#2c4f3a")[k % 3])
        if k % 4 < 2:
            canvas.lay(ribbon(path[-9:], 0.12 * unit), "#6d3a1c")
    fly = np.array([0.2 * wide, 0.8 * high])
    canvas.line(turned([(-0.75, 0), (0.25, 0)], 18, fly, unit), 0.08 * unit, EMBER)
    for a in (62, 112, 236, 286):
        canvas.lay(
            oval(
                fly + np.array([np.cos(np.radians(a + 18)), np.sin(np.radians(a + 18))]) * 0.42 * unit,
                0.85 * unit,
                0.2 * unit,
                a + 18,
            ),
            FOAM,
        )
    canvas.lay(oval(fly + turned([(0.3, 0)], 18)[0] * unit, 0.18 * unit, 0.18 * unit), INK)


old.SIGNED |= {"tulips": ("Marguerite & la rue Clarence, 2993", FOAM), "heron": ("Bao Whitlock-Roy, 2989", FOAM)}
old.DRAWINGS |= {"tulips": (tulips, "#f6dca6"), "heron": (heron, "#cfe0d2")}


def main(out):
    out = pathlib.Path(out)
    pictures = {}
    del old.DRAWINGS["eel"]  # its rings of lines could pass for an Indigenous pattern, and we do not make those up
    for name, (draw, ground) in old.DRAWINGS.items():
        for shape, ratio in SHAPES.items():
            metres = [HIGH * ratio, HIGH] if ratio < 1 else [HIGH * 1.1, HIGH * 1.1 / ratio]
            size = tuple(round(v * PER / 4) * 4 for v in metres)
            canvas = Canvas(metres, size, ground)
            dice = np.random.default_rng([7, *name.encode()])
            draw(canvas, dice)
            text, colour = old.SIGNED[name]
            canvas.sign(text, 0.17, 0.3, colour)
            pictures[name, shape] = canvas.painted(dice)
    order = sorted(pictures, key=lambda k: (-pictures[k].shape[0], k))
    wide = 2048
    x = y = row = 0
    at = {}
    for k in order:
        h, w = pictures[k].shape[:2]
        if x + w + 8 > wide:
            x, y, row = 0, y + row, 0
        at[k] = (x + 4, y + 4)
        x += w + 8
        row = max(row, h + 8)
    tall = next(k for k in (1024, 2048, 3072, 4096) if k >= y + row)
    sheet = np.zeros((tall, wide, 3), "f4")
    rows = []
    for k, (x, y) in at.items():
        p = np.clip(pictures[k], 0, 1)
        h, w = p.shape[:2]
        sheet[y - 4 : y + h + 4, x - 4 : x + w + 4] = np.pad(p, ((4, 4), (4, 4), (0, 0)), "edge")
        rows.append(
            {
                "id": k[0],
                "shape": round(w / h, 4),
                "at": [round(v, 6) for v in (x / wide, 1 - (y + h) / tall, w / wide, h / tall)],
            }
        )
    name = f"drawn-murals-{VERSION}"
    Image.fromarray((sheet * 255).round().astype("u1")).save(out / f"{name}.webp", quality=78, method=6)
    (out / f"{name}.json").write_text(json.dumps(rows))
    print(
        len(rows), "pictures", (wide, tall), "used to", y + row, f"{(out / f'{name}.webp').stat().st_size / 1e3:.0f} KB"
    )


PER = 56
main(sys.argv[1])
