"""Buildings of a university or a college: on its ground, or of that class. They never take a shop front. 7 is concrete and brown brick of the sixties, 8 the old brick and stone houses, 9 the glass of the last twenty years."""

import functools
import json

import numpy as np
import shapely
from land import HERE, MX, MY, to

CLASSES = {"university", "college"}
MODERN, OLD, GLASS = 7, 8, 9
SMALL, LOW = 420, 14  # an old house covers less than SMALL square metres and stands less than LOW metres high


@functools.lru_cache(1)
def ground():
    rows = json.loads((HERE / "cache/ov_land_use.geojson").read_text())["features"]
    return shapely.union_all(
        [
            shapely.transform(
                shapely.make_valid(shapely.from_geojson(json.dumps(f["geometry"]))),
                lambda p: np.stack(to.transform(p[:, 0], p[:, 1]), 1) - [MX, MY],
            )
            for f in rows
            if f["properties"].get("class") in CLASSES
        ]
    )


def metres(v):
    try:
        return float(str(v).replace("m", ""))
    except ValueError:
        return 0.0


def kind(own, area, tall, tags, home):
    """The mix by what the map says and else by a stable number of the building: of the larger ones one in four is glass."""
    if home or (area < SMALL and tall < LOW):
        return OLD
    if "glass" in str(tags.get("material", "")).lower():
        return GLASS
    return GLASS if abs(own) * 0.61803 % 1 < 0.25 else MODERN


def kinds(rows, homes, skip=("church", "cathedral", "chapel")):
    G = ground()
    shapely.prepare(G)
    out = {}
    for own, p, q in rows:
        c = q.get("class") or q.get("subtype") or ""
        if c in skip:
            continue
        if c in CLASSES or G.contains(p.representative_point()):
            out[own] = kind(
                own, p.area, metres(q.get("height")) or 3.5 * metres(q.get("building:levels")), q, c in homes
            )
    return out
