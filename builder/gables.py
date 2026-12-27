"""Walls for the neighbours' murals in the city of tomorrow: sides of houses that look onto a garden, not onto a path, and that many people on the paths can see.

sh py.sh gables.py <out.json> [data server]      rows [x, y, picture]: the middle of the wall's foot; the page looks the wall up again by that place.
"""

import base64
import io
import json
import pathlib
import sys
import urllib.request

import numpy as np
from PIL import Image

CELL, REACH, SIDE = 128, 11, 2 * 11 * 128
HOME = REACH * CELL
WIDE, TALL, FAR, APART, SAME, MOST = (6.0, 15.0), 7.5, 42, 130, 330, 40
FIRST = [(8, 10), (310, 760)]  # where people arrive, and the market: murals belong here first
PICTURES = ["canoe", "swifts", "hands", "tulips", "heron"]


def low(h):
    return h if h < 13.2 else 13.2 + (h - 13.2) * 0.2


def city(server):
    solid, paved, walls, trees, _sills = np.zeros((SIDE, SIDE), bool), np.full((SIDE, SIDE), -8.0, "f4"), [], [], []
    for i in range(-REACH, REACH):
        for j in range(-REACH, REACH):
            d = json.load(urllib.request.urlopen(f"{server}/tile/{i}/{j}"))
            f = lambda k: np.frombuffer(base64.b64decode(d[k]), "<f4")
            s = np.unpackbits(np.frombuffer(base64.b64decode(d["solid"]), "u1"))
            n = round(len(s) ** 0.5)
            at = np.ix_(
                range((j + REACH) * CELL, (j + REACH + 1) * CELL), range((i + REACH) * CELL, (i + REACH + 1) * CELL)
            )
            pick = (np.arange(CELL) * n) // CELL
            solid[at] = s.reshape(n, n)[np.ix_(pick, pick)] > 0
            m = np.asarray(Image.open(io.BytesIO(base64.b64decode(d["mask"].split(",")[1]))))[..., 0]
            pick = ((np.arange(CELL) + 0.5) * len(m) / CELL).astype(int)
            paved[at] = (m[np.ix_(pick, pick)] / 255 - 0.502) * 15.94
            walls += f("walls").reshape(-1, 8).tolist()
            t = f("trees").reshape(-1, 6)
            trees.append(t[:, :4])
    return solid, paved, np.array(walls), np.concatenate(trees)


def main(out, server="http://127.0.0.1:8318"):
    solid, paved, walls, trees = city(server)
    found = []
    look = lambda grid, x, y: grid[
        np.clip((y + HOME).astype(int), 0, SIDE - 1), np.clip((x + HOME).astype(int), 0, SIDE - 1)
    ]
    for ax, ay, bx, by, start, top, base, _ in walls:
        long, tall = np.hypot(bx - ax, by - ay), low(top)
        if start > 0.5 or not WIDE[0] <= long <= WIDE[1] or tall < TALL:
            continue
        dx, dy = (bx - ax) / long, (by - ay) / long
        nx, ny = dy, -dx
        mx, my = (ax + bx) / 2, (ay + by) / 2
        off = np.arange(2.5, 9)
        if (
            look(solid, mx + nx * off, my + ny * off).any()
            or (look(paved, mx + nx * np.array([2.0, 3.0]), my + ny * np.array([2.0, 3.0])) > -0.5).any()
        ):
            continue
        a, d = (
            q.ravel()
            for q in np.meshgrid(np.radians(np.arange(-60, 61, 6)) + np.arctan2(ny, nx), np.arange(8.0, FAR, 2))
        )
        px, py = mx + np.cos(a) * d, my + np.sin(a) * d
        on = look(paved, px, py) > 0.3
        if on.sum() < 6:
            continue
        steps = np.linspace(0.08, 0.96, 24)[:, None]
        clear = ~look(solid, mx + nx * 2 + (px - mx - nx * 2) * steps, my + ny * 2 + (py - my - ny * 2) * steps).any(0)
        near = trees[np.hypot(trees[:, 0] - mx, trees[:, 1] - my) < 14]
        ahead = (near[:, 0] - mx) * nx + (near[:, 1] - my) * ny
        aside = np.abs((near[:, 0] - mx) * dx + (near[:, 1] - my) * dy)
        hidden = ((ahead > 0) & (aside < long * 0.6)).sum()
        score = (on & clear).sum() / (1 + 0.8 * hidden) * min(1.4, long * min(tall, 14) / 90)
        seen = on & clear
        if not seen.any():
            continue
        best = np.argmin(
            np.where(seen, np.abs(np.hypot(px - mx, py - my) - 1.6 * long) + 9 * np.abs(a - np.arctan2(ny, nx)), 1e9)
        )
        score *= 1 + sum(1.6 * np.exp(-np.hypot(mx - hx, my - hy) / 160) for hx, hy in FIRST)
        if score > 5:
            found.append(
                (
                    float(score),
                    float(mx),
                    float(my),
                    float(long),
                    float(tall),
                    (
                        round(float(px[best]), 1),
                        round(float(py[best]), 1),
                        round(float(np.arctan2(my - py[best], mx - px[best])), 2),
                    ),
                )
            )
    found.sort(reverse=True)
    kept = []
    for score, x, y, wide, tall, view in found:
        if len(kept) == MOST or any(np.hypot(x - k[0], y - k[1]) < APART for k in kept):
            continue
        near = {k[4] for k in kept if np.hypot(x - k[0], y - k[1]) < SAME}
        count = {p: sum(k[4] == p for k in kept) for p in PICTURES}
        shape = wide / min(tall, 14)
        fits = sorted(
            PICTURES,
            key=lambda p: (
                p in near,
                count[p],
                abs(np.log(shape / {"canoe": 1.6, "swifts": 0.6, "hands": 0.8, "tulips": 1.0, "heron": 1.0}[p])),
            ),
        )
        kept.append((round(x, 2), round(y, 2), round(wide, 2), round(tall, 2), fits[0]))
        print(f"{score:5.1f}", *kept[-1], "seen from", *view)
    pathlib.Path(out).write_text("[\n" + ",\n".join(json.dumps([k[0], k[1], k[4]]) for k in kept) + "\n]\n")
    print(
        len(found),
        "walls good enough,",
        len(kept),
        "kept; shapes",
        np.round(np.percentile([k[2] / min(k[3], 14) for k in kept], (5, 25, 50, 75, 95)), 2),
    )


main(*sys.argv[1:])
