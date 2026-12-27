import json
import math
import os
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
home, out, built, runs = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), sys.argv[3], sys.argv[4:]
views = json.loads((home / "views.json").read_text())["views"]
z = np.load(home / "flat" / "cams.npz")
K, (wide, high) = z["K"], z["size"]
b = min(2 * K[0, 0] * math.tan(math.radians(34)) * 16 / 9, wide)
face, top = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 15), 26


def sheet(path, heads, rows, W, H):
    page = Image.new("RGB", (W * len(heads), (H + top) * len(rows) + top), (24, 24, 24))
    pen = ImageDraw.Draw(page)
    for k, t in enumerate(heads):
        pen.text((k * W + 8, 5), t, (255, 255, 255), face)
    for n, (said, pictures) in enumerate(rows):
        y = top + n * (H + top)
        for k, q in enumerate(pictures):
            im = (
                q
                if isinstance(q, Image.Image)
                else Image.open(q)
                if q.exists()
                else Image.new("RGB", (W, H), (60, 60, 60))
            )
            page.paste(im.convert("RGB").resize((W, H), Image.LANCZOS), (k * W, y))
        pen.text((8, y + H + 5), said, (220, 220, 220), face)
    page.save(path, quality=90)
    print(page.size, path)


near = lambda n: Image.open(home / "flat" / "images" / n).crop(
    (int(wide / 2 - b / 2), int(high / 2 - b * 9 / 32), int(wide / 2 + b / 2), int(high / 2 + b * 9 / 32))
)
labels = [f"Photo look, run {n + 1}" for n in range(len(runs))]
for part, some in (("a", views[:4]), ("b", views[4:])):
    sheet(
        out.with_stem(out.stem + "_" + part),
        labels + ["Nearest photo, kept out of the training", "Our built street, same place"],
        [
            (
                f"{v['view']}: nobody photographed this view. At ({v['x']}, {v['y']}), {v['beside']} m beside the bicycle's path; nearest photo {v['nearest'][:-4]}",
                [home / "runs" / r / f"view_{v['view']}.png" for r in runs]
                + [near(v["nearest"]), WORKSHOP / "bank" / f"{built}_{v['view']}.png"],
            )
            for v in some
        ],
        640,
        360,
    )
half = lambda q, right: Image.open(q).crop((800 * right, 0, 800 + 800 * right, 600))
held = sorted((home / "runs" / runs[-1]).glob("held_*.png"))
sheet(
    out.with_stem(out.stem + "_kept_out"),
    ["Real photo, kept out of the training"] + [f"Ours, run {n + 1}, same place" for n in range(len(runs))],
    [("photo " + q.stem[5:], [half(q, 0)] + [half(home / "runs" / r / q.name, 1) for r in runs]) for q in held],
    480,
    360,
)
