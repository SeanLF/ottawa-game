"""Decodes what site/data packs: base64 of gzip, and 14-byte lot records."""

import base64
import gzip
import json
from functools import cache
from pathlib import Path

import numpy as np
import shapely

SITE = Path(__file__).resolve().parent.parent / "site"
FILES = sorted((SITE / "data").glob("*.json"))
LOT = np.dtype(
    [("x", "<u2"), ("z", "<u2"), ("l", "u1"), ("d", "u1"), ("a", "<u2")]
    + [("floors", "u1"), ("fabric", "u1"), ("ground", "u1"), ("seed", "u1"), ("block", "<u2")]
)


def refuse(name):
    raise ValueError(f"{name} in JSON")


@cache
def load(name):
    return json.loads((SITE / "data" / f"{name}.json").read_text(), parse_constant=refuse)


def unpack(text, dtype):
    return np.frombuffer(gzip.decompress(base64.b64decode(text)), dtype)


def lots(city):
    return unpack(city["bld"], LOT)


def fabrics():
    return json.loads((SITE / "plan" / "fabrics.json").read_text())


def lot_centres(city):
    records = lots(city)
    ox, oz = city["o"]
    return records["x"] / 2 + ox, records["z"] / 2 + oz


def block_residents(city):
    """Residents and metres to the nearest park, per block."""
    homes, park_distance = unpack(city["bi"], "<u2").reshape(-1, 5)[:, :2].T.astype(float)
    return homes * 2.15, park_distance


def area(polygons):
    """[[outer, hole, ...], ...] with each ring as flat x, z pairs."""
    rings = [[np.reshape(ring, (-1, 2)) for ring in polygon] for polygon in polygons]
    return shapely.union_all(shapely.make_valid([shapely.Polygon(r[0], r[1:]) for r in rings]))
