"""Mapped parts as the tiers the block builder stacks: one shape per layer of height, so a tower stands on its podium and no wall runs between two parts of one height.
tile.py asks tiers(number, polygon, lowest level of the scan) and gets [(shape, from, to), ...] or None; None means: take the levels of the laser scan as before."""

import functools
import json
from pathlib import Path

import numpy as np
import shapely

RULES = {
    "cover": 0.6,
    "near": 2.0,
    "trust": 4.0,
    "share": 0.25,
    "storey": 3.3,
    "least": 12.0,
    "seen": 2.5,
    "same": 0.96,
    "bare": 0.04,
}


def top(p):
    """How high a part is: what the map says where the scan agrees, else what was measured, else its storeys (built after the scan)."""
    seen = p["measured"][1]
    said = p["height"] - p.get("rise", 0) / 2 if p.get("height") else None
    if said and (seen < RULES["seen"] or abs(said - seen) <= max(RULES["trust"], RULES["share"] * said)):
        return said
    return seen if seen >= RULES["seen"] else max(RULES["seen"], p.get("floors", 1) * RULES["storey"])


def levels(heights, areas):
    """Heights that lie close together become one, so that no wall of a hand's breadth is left between them."""
    out = np.array(heights, float)
    order = np.argsort(out, kind="stable")
    group = []

    def close():
        if group:
            out[group] = np.average(out[group], weights=np.array(areas)[group])

    for k in order:
        if group and heights[k] - heights[group[0]] > RULES["near"]:
            close()
            group = []
        group.append(k)
    close()
    return np.round(out, 2)


def whole(g):
    g = shapely.make_valid(g).buffer(0.12, join_style="mitre").buffer(-0.12, join_style="mitre").simplify(0.2)
    return [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area >= RULES["least"]]


def stack(parts, outline, low=None):
    if not parts:
        return None
    shapes = [shapely.Polygon(p["ring"], p["holes"]).buffer(0) for p in parts]
    joined = shapely.unary_union(shapes)
    if joined.intersection(outline).area < RULES["cover"] * outline.area:
        return None
    bare = outline.difference(joined.buffer(0.3))
    tops = [top(p) for p in parts]
    if low and bare.area > RULES["bare"] * outline.area:
        shapes.append(bare)
        tops.append(min(low, max(tops)))  # what no part covers is as high as the scan's lowest level
    high = levels(tops, [max(q.area, 0.1) for q in shapes])
    steps = sorted(set(high.tolist()))
    layers = [([outline], 0.0, steps[0])]
    for lo, hi in zip(steps[:-1], steps[1:]):
        up = whole(shapely.unary_union([q for q, h in zip(shapes, high) if h >= hi]).intersection(outline))
        was, a, _ = layers[-1]
        if sum(q.area for q in up) >= RULES["same"] * sum(q.area for q in was):
            layers[-1] = (was, a, hi)
        else:
            layers.append((up, lo, hi))
    return [(q, a, b) for l, a, b in layers for q in l]


@functools.cache
def known():
    f = Path(__file__).resolve().parent / "cache/parts/parts.json"
    return {b["own"]: b["parts"] for b in json.loads(f.read_text())} if f.exists() else {}


def tiers(number, polygon, low=None):
    parts = known().get(number)
    if not parts or len(parts) < 2:
        return None
    return stack(
        [
            {
                **p,
                "ring": [[x - 0.5, y] for x, y in p["ring"]],
                "holes": [[[x - 0.5, y] for x, y in h] for h in p["holes"]],
            }
            for p in parts
        ],
        polygon,
        low,
    )
