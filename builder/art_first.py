"""Which missing figures Sean passes first: those within 60 m of a main street downtown, the highest first; what stands within 12 m of each other counts as one. usage: art_first.py art.json out.tsv"""

import json
import re
import sys

import numpy as np
import osmium
import shapely

from art import SRC
from land import MX, MY, to

MAIN = re.compile(
    r"^(Wellington|Rideau|Elgin|Sparks|Bank|Metcalfe|O'Connor|Queen|Albert|Slater|York|George|Dalhousie|Murray|Clarence|Booth|Kent|Lyon) Street|^(Laurier|Sussex|Mackenzie|King Edward|Nicholas|Colonel By|Queen Elizabeth|Saint Patrick)|Rue (Rideau|Sparks|Bank)"
)


def streets():
    for o in (
        osmium.FileProcessor(SRC, osmium.osm.NODE | osmium.osm.WAY)
        .with_locations()
        .with_filter(osmium.filter.KeyFilter("highway"))
    ):
        if o.is_way() and MAIN.search(o.tags.get("name", "")):
            g = [(q.lon, q.lat) for q in o.nodes if q.location.valid()]
            if len(g) > 1:
                p = np.stack(to.transform(*np.array(g).T), 1) - [MX, MY]
                if np.hypot(*(p.mean(0) - [50, 350])) < 1500:
                    yield o.tags["name"], shapely.LineString(p)


def main():
    rows = [r for r in json.load(open(sys.argv[1])) if r["form"] == "figure" and not r["stands"]]
    S = list(streets())
    names, lines = [n for n, _ in S], shapely.STRtree([l for _, l in S])
    groups = []
    for r in rows:
        k = lines.nearest(shapely.Point(r["x"], r["y"]))
        r["street"] = names[k]
        r["off"] = round(float(shapely.Point(r["x"], r["y"]).distance(lines.geometries[k])), 0)
        g = next((g for g in groups if np.hypot(g[0]["x"] - r["x"], g[0]["y"] - r["y"]) < 12), None)
        (g.append(r) if g else groups.append([r]))
    best = [(sorted(g, key=lambda r: (not r["name"], r["how"] == "doubt", -r["high"]))[0], len(g)) for g in groups]
    best.sort(
        key=lambda q: (
            q[0]["off"] > 60,
            q[0]["how"] == "doubt" and not q[0]["name"],
            round(q[0]["off"] / 20) if q[0]["off"] > 60 else 0,
            -min(q[0]["high"], 6) if q[0]["how"] != "doubt" else -3,
        )
    )
    with open(sys.argv[2], "w") as f:
        f.write("name\tartist\tkind\theight\theight from\tx\ty\tstreet\tmetres off\tparts\tsource\n")
        for r, n in best:
            f.write(
                "\t".join(
                    str(v or "")
                    for v in (
                        r["name"],
                        r["artist"],
                        r["kind"],
                        "?" if r["how"] == "doubt" else r["high"],
                        r["how"],
                        r["x"],
                        r["y"],
                        r["street"],
                        r["off"],
                        n,
                        r["source"],
                    )
                )
                + "\n"
            )
    print(
        len(rows),
        "rows",
        len(best),
        "places",
        sum(1 for r, _ in best if r["off"] <= 60),
        "within 60 m of a main street",
    )


if __name__ == "__main__":
    main()
