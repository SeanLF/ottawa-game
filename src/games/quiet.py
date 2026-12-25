import json
import pathlib
import sys

import numpy as np
import shapely
from pyproj import Transformer

GROW, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).with_name("quiet.json")
MIDDLE = np.load(next(p for p in GROW.parents if (p / "lidar/block.npz").exists()) / "lidar/block.npz")["mid"]
TO = Transformer.from_crs(4326, 2959, always_xy=True)
SPOTS = {"National War Memorial", "Cenotaph and Tomb of the Unknown Soldier", "National Holocaust Monument", "National Aboriginal Veterans Monument", "Peacekeeping Monument", "The 1812 War Memorial"}
GROUNDS = {"National Monument of Canada's Mission in Afghanistan"}


def features(name):
    return json.loads((GROW / f"cache/ov_{name}.geojson").read_text())["features"]


def called(feature):
    return (feature["properties"].get("names") or {}).get("primary") or ""


def local(points):
    x, y = TO.transform([p[0] for p in points], [p[1] for p in points])
    return np.c_[x, y] - MIDDLE


rows = [{"name": called(f), "ring": [local([f["geometry"]["coordinates"]])[0].round(1).tolist()]} for f in features("place") if called(f) in SPOTS]
for f in features("land_use"):
    if f["properties"].get("class") == "cemetery" or called(f) in GROUNDS:
        shape = shapely.Polygon(local(f["geometry"]["coordinates"][0])).buffer(3).simplify(3)
        rows.append({"name": called(f), "ring": np.array(shape.exterior.coords)[:-1].round(1).tolist()})
missing = (SPOTS | GROUNDS) - {r["name"] for r in rows}
if missing:
    sys.exit(f"not in the data: {missing}")
OUT.write_text(json.dumps({"room": 90, "places": sorted(rows, key=lambda r: r["name"])}, ensure_ascii=False) + "\n")
print(*(f"{r['name']}: {len(r['ring'])} points, first {r['ring'][0]}" for r in rows), sep="\n")
