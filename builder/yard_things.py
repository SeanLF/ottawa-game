"""What stands in streets, parks and gardens of the whole region: one pass over the map file that region.py already has. Points and short lines, in metres, with their tags."""

import json
import time

import numpy as np

from region import KEEP, sides

OUT = KEEP / "things.parquet"
KEYS = {
    "natural": {"tree", "tree_row", "shrubbery"},
    "amenity": {
        "bench",
        "waste_basket",
        "post_box",
        "shelter",
        "bicycle_parking",
        "public_bookcase",
        "drinking_water",
        "fountain",
        "telephone",
        "bbq",
        "charging_station",
        "lounger",
        "recycling",
    },
    "emergency": {"fire_hydrant"},
    "highway": {"street_lamp", "stop"},
    "barrier": {"fence", "hedge", "wall", "retaining_wall"},
    "leisure": {"playground", "picnic_table", "pitch", "fitness_station", "bleachers", "ice_rink"},
    "playground": None,
    "man_made": {"flagpole"},
}


def wanted(tags):
    return next((f"{k}={tags[k]}" for k, v in KEYS.items() if k in tags and (v is None or tags[k] in v)), None)


def main():
    import osmium
    import pyarrow as pa
    import pyarrow.parquet as pq

    t = time.time()
    rows = []
    for o in (
        osmium.FileProcessor(str(KEEP / "ottawa.osm.pbf"), osmium.osm.NODE | osmium.osm.WAY)
        .with_locations()
        .with_filter(osmium.filter.KeyFilter(*KEYS))
    ):
        what = wanted(o.tags)
        if not what:
            continue
        q = [(n.lon, n.lat) for n in o.nodes if n.location.valid()] if o.is_way() else [(o.lon, o.lat)]
        if q:
            rows.append(
                (
                    o.id,
                    o.is_way(),
                    what,
                    [p[0] for p in q],
                    [p[1] for p in q],
                    json.dumps(dict((k.k, k.v) for k in o.tags)),
                )
            )
    size = np.array([len(r[3]) for r in rows])
    x, y = sides(np.concatenate([r[3] for r in rows]), np.concatenate([r[4] for r in rows]))
    cut = np.cumsum(size)[:-1]
    X, Y = np.split(np.round(x, 2), cut), np.split(np.round(y, 2), cut)
    T = pa.table(
        {
            "id": [r[0] for r in rows],
            "way": [r[1] for r in rows],
            "what": [r[2] for r in rows],
            "x": pa.array(X, pa.list_(pa.float32())),
            "y": pa.array(Y, pa.list_(pa.float32())),
            "tags": [r[5] for r in rows],
        }
    )
    w = OUT.with_suffix(".tmp")
    pq.write_table(T, w, compression="zstd")
    w.replace(OUT)
    import collections

    print(
        len(rows),
        "things",
        round(OUT.stat().st_size / 1e6, 1),
        "MB",
        round(time.time() - t),
        "s",
        collections.Counter(r[2] for r in rows).most_common(40),
    )


if __name__ == "__main__":
    main()
