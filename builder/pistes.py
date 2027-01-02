"""Lines for people on skis and on wheels from OpenStreetMap, in our own metres: groomed ski trails (piste:type=nordic with grooming) and paved paths along the canal and the river."""

import json
import pathlib

import numpy as np
import osmium

from region import KEEP, sides

STEP, PAGE = 6.0, pathlib.Path(__file__).parent / "page/models"


def groomed(t):
    """1 for a classic track, 2 for a skating lane, 3 for both, 0 for no groomed trail."""
    how = t.get("piste:grooming", "") if "nordic" in t.get("piste:type", "") else ""
    return int("classic" in how) + 2 * int("skating" in how)


def rolled(t):
    """4 for a path that people skate on: paved, and along the canal or the river."""
    name = t.get("name", "")
    return 4 * int(
        t.get("highway") in ("cycleway", "path")
        and t.get("surface") in ("asphalt", "concrete", "paved")
        and "Pathway" in name
        and ("Canal" in name or "Ottawa River" in name)
        and t.get("tunnel", "no") == "no"
    )


def main():
    ways = {"pistes": [], "rolls": []}
    for o in (
        osmium.FileProcessor(str(KEEP / "ottawa.osm.pbf"), osmium.osm.NODE | osmium.osm.WAY)
        .with_locations()
        .with_filter(osmium.filter.KeyFilter("piste:type", "highway").enable_for(osmium.osm.WAY))
    ):
        if not o.is_way():
            continue
        t = {k.k: k.v for k in o.tags}
        for name, kind in (("pistes", groomed(t)), ("rolls", rolled(t))):
            q = [(n.lon, n.lat) for n in o.nodes if n.location.valid()] if kind else []
            if len(q) > 1:
                ways[name].append((kind, q))
    for name, rows in ways.items():
        x, y = sides(*np.concatenate([np.array(q) for _, q in rows]).T)
        at = np.r_[0, np.cumsum([len(q) for _, q in rows])]
        out, long = [], 0
        for k, (kind, _) in enumerate(rows):
            p = np.c_[x[at[k] : at[k + 1]], y[at[k] : at[k + 1]]]
            far = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
            long += far[-1]
            if far[-1] < 3:
                continue
            s = np.linspace(0, far[-1], max(2, round(far[-1] / STEP) + 1))
            q = np.c_[np.interp(s, far, p[:, 0]), np.interp(s, far, p[:, 1])]
            for _ in range(2):
                q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
            d = np.round(q * 10).astype(int)
            out.append([kind, *d[0].tolist(), *np.diff(d, axis=0).reshape(-1).tolist()])
        f = PAGE / f"{name}.json"
        f.write_text(json.dumps(out, separators=(",", ":")))
        print(name, len(out), "lines", round(long / 1000, 1), "km", round(f.stat().st_size / 1e3), "KB")


if __name__ == "__main__":
    main()
