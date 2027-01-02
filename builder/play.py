"""Where children are: playgrounds and schools from the cached city data, markets where the city of tomorrow has its stalls, as [kind, x, y, reach] in metres.

sh py.sh play.py <out.json>
"""

import json
import pathlib
import sys

import numpy as np
import shapely
from shapely.geometry import shape

from squares import flat

HERE = pathlib.Path(__file__).resolve().parent
REACH = 3200
AREAS = {"playground": "playground", "school": "school", "kindergarten": "school"}
PLACES = {"elementary_school": "school", "preschool": "school", "middle_school": "school", "playground": "playground"}


def main(out):
    to, found = flat(), []
    for f in json.loads((HERE / "cache/ov_land_use.geojson").read_text())["features"]:
        kind = AREAS.get(f["properties"].get("class"))
        if not kind:
            continue
        g = shapely.transform(shape(f["geometry"]), lambda c: to(c[:, 0], c[:, 1]))
        c = g.centroid
        found.append((kind, c.x, c.y, min(60, (g.area / np.pi) ** 0.5)))
    for f in json.loads((HERE / "cache/ov_place.geojson").read_text())["features"]:
        kind = PLACES.get((f["properties"].get("categories") or {}).get("primary"))
        if kind and f["properties"].get("confidence", 0) > 0.5:
            x, y = to(*f["geometry"]["coordinates"])
            found.append((kind, x, y, 12))
    kept = []
    for kind, x, y, r in sorted(found, key=lambda s: -s[3]):
        if np.hypot(x, y) < REACH and all(k != kind or np.hypot(x - a, y - b) > max(20, q) for k, a, b, q in kept):
            kept.append((kind, float(x), float(y), float(r)))
    stalls = [
        (r["x"], r["y"])
        for r in json.loads((HERE.parent / "src/place/street/props/prop-rows.json").read_text())
        if r["model"].startswith("stall_")
    ]
    for x, y in stalls:
        if all(k != "market" or np.hypot(x - a, y - b) > 40 for k, a, b, _ in kept):
            kept.append(("market", x, y, 10.0))
    kept.sort(key=lambda s: (s[0], round(s[1])))
    pathlib.Path(out).write_text(
        "[\n" + ",\n".join(json.dumps([k, round(x, 1), round(y, 1), round(r)]) for k, x, y, r in kept) + "\n]\n"
    )
    print(
        {k: sum(s[0] == k for s in kept) for k in ("playground", "school", "market")},
        sorted(kept, key=lambda s: np.hypot(s[1], s[2]))[:8],
    )


main(sys.argv[1])
