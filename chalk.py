"""Children's chalk for the city of tomorrow: the old game's drawings (source/unreal/export/chalk.json) as one atlas, and the places where children draw.

sh py.sh chalk.py <out folder>   writes chalk-N.webp and chalk-N.json; N is VERSION, because a page may be reading the old one.
"""
import json, pathlib, sys
import numpy as np
from PIL import Image
HERE = pathlib.Path(__file__).resolve().parent; OLD = HERE.parent / "source/unreal/export"; sys.path.insert(0, str(OLD))
import chalk  # noqa: E402
MORE = HERE / "chalk-more.json"; VERSION, PER, EDGE = 3, 176, 6


def packed(sizes, wide):
    """Each drawing at the lowest free corner, the largest first."""
    at = {}
    for name, (w, h) in sorted(sizes.items(), key=lambda s: (-s[1][1], -s[1][0], s[0])):
        laid = [(*at[n], *sizes[n]) for n in at]; spots = [(y, x) for y in {0} | {b + d for _, b, _, d in laid} for x in {0} | {a + c for a, _, c, _ in laid} if x + w <= wide and all(x >= a + c or a >= x + w or y >= b + d or b >= y + h for a, b, c, d in laid)]
        y, x = min(spots); at[name] = (x, y)
    return at, max(at[n][1] + sizes[n][1] for n in at)


HALF = {"dragon": 0.5, "tram": 0.4, "rainbow": 0.45, "house": 0.45, "cat": 0.6, "family": 0.45}
STICKS = [("pink", "blue"), ("yellow",), ("green", "pink", "white"), ("orange", "yellow")]


def halved(told, share):
    """A drawing somebody was called away from: its first outlines, nothing filled in."""
    lines = [s for s in told["strokes"] if s[1] != "fill"]
    return {"metres": told["metres"], "strokes": lines[: max(2, round(len(lines) * share))]}


def sticks(colours, dice, size=(0.3, 0.2), per=PER * 2, fine=4):
    """Fat pieces of pavement chalk as they lie on the ground, seen from above, with their shadow and crumbs."""
    wide, high = (round(v * per) * fine for v in size); light, cover = np.full((high, wide, 3), 0.95, "f4"), np.zeros((high, wide), "f4"); Y, X = np.mgrid[0:high, 0:wide] / (per * fine)
    for k, name in enumerate(colours):
        x, y = size[0] * (k + 0.5) / len(colours) + dice.normal(0, 0.008), size[1] / 2 + dice.normal(0, 0.02); a, long, r = dice.uniform(0.6, 2.5), dice.uniform(0.028, 0.045), 0.0125; hue = np.array([int(chalk.STICKS[name][i:i + 2], 16) / 255 for i in (1, 3, 5)], "f4")
        for off, dark in ((0.007, True), (0, False)):
            along, across = (X - x - off) * np.cos(a) + (Y - y - off) * np.sin(a), (Y - y - off) * np.cos(a) - (X - x - off) * np.sin(a); d = np.maximum(np.abs(along) - long, np.abs(across) - r)
            if dark: put, colour = np.clip(-d / 0.004 + 0.6, 0, 1) * 0.55, np.full((high, wide, 3), 0.12, "f4")
            else: put, colour = np.clip(-d / 0.0012, 0, 1), hue * (0.62 + 0.42 * np.sqrt(np.clip(1 - (across / r + 0.25) ** 2, 0, 1)))[..., None] + 0.12 * (np.abs(along) > long - 0.004)[..., None]
            light += (colour - light) * (put / np.maximum(put + cover * (1 - put), 1e-3))[..., None]; cover = put + cover * (1 - put)
        for _ in range(9):
            cx, cy, cr = x + dice.normal(0, 0.03), y + dice.normal(0, 0.03), dice.uniform(0.001, 0.003); put = (np.hypot(X - cx, Y - cy) < cr) * 0.9; light = np.where((put > cover)[..., None], hue, light); cover = np.maximum(cover, put)
    small = lambda m: m.reshape(high // fine, fine, wide // fine, fine, -1).mean((1, 3))
    c = small(cover); return np.concatenate([np.clip(small(light * cover[..., None]) / np.maximum(c, 1e-3), 0, 1), c], 2)[::1]


def main(out):
    """The atlas: whole drawings, a few left half done, scribbles, and the chalk itself."""
    out = pathlib.Path(out); out.mkdir(parents=True, exist_ok=True); more = json.loads(MORE.read_text())
    drawn = {n.removeprefix("chalk_"): d for n, d in (chalk.DRAWINGS | more).items()}; drawn |= {f"half-{n}": halved(drawn[n], share) for n, share in HALF.items()}
    sort = lambda n: "game" if n == "hopscotch" else next((k for k in ("half", "scribble", "stick") if n.startswith(k)), "whole")
    pictures = {}
    for name, d in drawn.items():
        chalk.DRAWINGS[name] = d; m = chalk.chalked(name, {"chalk": name, "metres": d["metres"]}, None, PER); pictures[name] = (d["metres"], np.concatenate([m["colour"], m["alpha"]], 2))
    for k, colours in enumerate(STICKS): pictures[f"stick-{k}"] = ([0.3, 0.2], sticks(colours, np.random.default_rng(k)))
    sizes = {n: (p.shape[1] + 2 * EDGE, p.shape[0] + 2 * EDGE) for n, (_, p) in pictures.items()}
    wide = 2048; at, high = packed(sizes, wide); tall = next(k for k in (512, 1024, 2048, 4096) if k >= high); sheet = np.zeros((tall, wide, 4), "f4"); sheet[..., :3] = 0.95; rows = []
    for name, (metres, p) in pictures.items():
        (x, y), (w, h) = at[name], sizes[name]; sheet[y + EDGE:y + h - EDGE, x + EDGE:x + w - EDGE] = p
        rows.append({"id": name, "sort": sort(name), "metres": metres, "at": [round(v, 5) for v in ((x + EDGE) / wide, 1 - (y + h - EDGE) / tall, (w - 2 * EDGE) / wide, (h - 2 * EDGE) / tall)]})
    sheet[..., :3][sheet[..., 3] < 0.004] = 0.95; name = f"drawn-chalk-{VERSION}"
    Image.fromarray((sheet.clip(0, 1) * 255).round().astype("u1"), "RGBA").save(out / f"{name}.webp", quality=70, alpha_quality=70, method=6, exact=True)
    (out / f"{name}.json").write_text(json.dumps(rows)); print(len(rows), "drawings", (wide, tall), "used to", high, f"{(out / f'{name}.webp').stat().st_size / 1e3:.0f} KB")


main(sys.argv[1])
