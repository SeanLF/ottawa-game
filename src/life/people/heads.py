"""What the skin of a head has beyond the sheet of its person: the finest colour, pores and shine, for whoever stands close.
Run: uv run --with pillow --with numpy python src/life/people/heads.py <folder of the people> <folder for the pictures> [person ...]
Then pack them with ktx, as in the last line of each run. Red and green are the slope of the skin, blue is its shine, alpha the light that the smaller sheet has lost."""

import json
import os
import sys

import numpy as np
from PIL import Image

SOURCE, OUT, *ONLY = sys.argv[1:]
RULES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "heads.json")))
(X0, Y0, X1, Y1), WIDE = RULES["window"], 2048
LUM = np.array([0.3, 0.59, 0.11])


def part(slot, kind):
    for e in ("jpg", "png"):
        f = f"{SOURCE}/extras/{slot}_{kind}.{e}"
        if os.path.exists(f):
            return Image.open(f).convert("RGB")
    raise SystemExit(f"no {slot}_{kind}")


def cropped(im):
    im = im.resize((WIDE, WIDE), Image.LANCZOS)
    return np.asarray(im.crop([round(q * WIDE) for q in (X0, Y0, X1, Y1)])).astype(float) / 255


os.makedirs(OUT, exist_ok=True)
for i in ONLY or sorted(f[:-5] for f in os.listdir(f"{SOURCE}/bound") if "_Adult_" in f):
    slot = next(p["slot"] for p in json.load(open(f"{SOURCE}/bound/{i}.json"))["parts"] if p["slot"].endswith("_head"))
    colour, slope, shine = part(slot, "color"), cropped(part(slot, "normal")), cropped(part(slot, "specular"))
    linear = lambda c: (c @ LUM) ** 2.2
    fine, coarse = linear(cropped(colour)), linear(cropped(colour.resize((512, 512), Image.LANCZOS)))
    lost = np.clip(np.log2((fine + 0.004) / (coarse + 0.004)) / RULES["stops"] / 2 + 0.5, 0, 1)
    out = np.dstack([slope[..., 0], slope[..., 1], shine @ LUM, lost])
    Image.fromarray((out * 255).round().astype(np.uint8), "RGBA").save(f"{OUT}/{i}.png")
    print(
        i,
        slot,
        out.shape,
        "shine",
        round(float((shine @ LUM).mean()), 3),
        "lost",
        round(float(np.abs(lost - 0.5).mean()), 4),
        flush=True,
    )
