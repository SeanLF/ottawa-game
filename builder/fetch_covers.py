import json
import os
import sys
import time
import urllib.parse

from land import HERE, MX, MY, get

HOME = "https://maps.ottawa.ca/arcgis/rest/services/"
REACH = 3100
LAYERS = {
    "sanitary": "WaterandWastewaterInfrastructure/MapServer/7",
    "storm": "WaterandWastewaterInfrastructure/MapServer/17",
    "combined": "WaterandWastewaterInfrastructure/MapServer/26",
    "basin": "WaterandWastewaterInfrastructure/MapServer/37",
    "hydrant": "WaterandWastewaterInfrastructure/MapServer/32",
}
THINGS = {
    "bench": "Parks_Inventory/MapServer/28",
    "fountain": "Miscellaneous/MapServer/0",
    "machine": "Parking/MapServer/0",
    "rack": "Parking/MapServer/10",
    "repair": "CyclingMap/MapServer/2",
}


def ask(layer, **more):
    return json.loads(
        get(
            f"{HOME}{layer}/query?"
            + urllib.parse.urlencode(
                {
                    "where": "1=1",
                    "geometry": f"{MX - REACH},{MY - REACH},{MX + REACH},{MY + REACH}",
                    "geometryType": "esriGeometryEnvelope",
                    "inSR": 2959,
                    "outSR": 2959,
                    "f": "json",
                    **more,
                }
            )
        )
    )


def points(layer):
    ids = sorted(ask(layer, returnIdsOnly="true").get("objectIds") or [])
    out = []
    for k in range(0, len(ids), 400):
        d = ask(layer, where=f"OBJECTID>={ids[k]} AND OBJECTID<={ids[min(k + 399, len(ids) - 1)]}", outFields="*")
        out += [
            {
                "at": [round(f["geometry"]["x"] - MX, 2), round(f["geometry"]["y"] - MY, 2)],
                "tags": {q: v for q, v in f["attributes"].items() if v not in (None, "", " ")},
            }
            for f in d.get("features", [])
            if f.get("geometry")
        ]
        time.sleep(0.15)
    return out


if __name__ == "__main__":
    name, layers = ("city_things", THINGS) if "things" in sys.argv else ("city_covers", LAYERS)
    f = HERE / f"cache/{name}.json"
    out = {n: points(l) for n, l in layers.items()}
    k = HERE / f"cache/tmp_covers_{os.getpid()}"
    k.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False))
    os.replace(k, f)
    print({n: len(v) for n, v in out.items()}, f.stat().st_size // 1000, "kB")
    for n, v in out.items():
        print(n, len(v), str(v[:2])[:420])
