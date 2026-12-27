"""What lies around a place, for the whole region: whole features, never cut, with their own ids. The files come from region.py."""

import collections, functools, pathlib, numpy as np

KEEP = pathlib.Path(__file__).resolve().parent / "cache/region"
BLOCK, SIDE = 128, 16
square = lambda i, j: (i // SIDE, j // SIDE)


@functools.cache
def index(kind):
    """The outline of every feature, small enough to stay in memory; the rows themselves are read when asked for."""
    import pyarrow.parquet as pq

    f = pq.ParquetFile(KEEP / f"{kind}.parquet")
    t = f.read(["x0", "y0", "x1", "y1"])
    return (
        f,
        np.stack([t[k].to_numpy() for k in ("x0", "y0", "x1", "y1")]),
        np.cumsum([0] + [f.metadata.row_group(g).num_rows for g in range(f.num_row_groups)]),
    )


def rows(kind, x0, y0, x1, y1):
    import pyarrow as pa

    f, b, start = index(kind)
    at = np.flatnonzero((b[0] < x1) & (b[2] >= x0) & (b[1] < y1) & (b[3] >= y0))
    out = []
    for g in np.unique(np.searchsorted(start, at, "right") - 1):
        mine = at[(at >= start[g]) & (at < start[g + 1])] - start[g]
        out += f.read_row_group(int(g)).take(pa.array(mine)).to_pylist()
    return out


def feature(r):
    import shapely

    g = shapely.geometry.mapping(shapely.from_wkb(r["geometry"]))
    return {
        "type": "Feature",
        "id": r["id"],
        "geometry": g,
        "properties": {k: v for k, v in r.items() if k not in ("id", "geometry", "x0", "y0", "x1", "y1")},
    }


def area(kind, x0, y0, x1, y1):
    return [feature(r) for r in rows(kind, x0, y0, x1, y1)]


def every(kind):
    return area(kind, -np.inf, -np.inf, np.inf, np.inf)


@functools.lru_cache(24)
def around(kind, a, b, reach):
    s = BLOCK * SIDE
    return area(kind, a * s - reach, b * s - reach, (a + 1) * s + reach, (b + 1) * s + reach)


def near(kind, i, j, reach=600):
    return around(kind, *square(i, j), reach)


def osm(x0, y0, x1, y1):
    """Overpass form: ways with node numbers, geometry and tags, then the tagged nodes."""
    ways = [
        {
            "type": "way",
            "id": r["id"],
            "bounds": {
                "minlat": min(r["lat"]),
                "minlon": min(r["lon"]),
                "maxlat": max(r["lat"]),
                "maxlon": max(r["lon"]),
            },
            "nodes": r["nodes"],
            "geometry": [{"lat": a, "lon": o} for o, a in zip(r["lon"], r["lat"])],
            "tags": dict(r["tags"]),
        }
        for r in rows("way", x0, y0, x1, y1)
    ]
    return {
        "elements": ways
        + [
            {"type": "node", "id": r["id"], "lat": r["lat"], "lon": r["lon"], "tags": dict(r["tags"])}
            for r in rows("node", x0, y0, x1, y1)
        ]
    }
