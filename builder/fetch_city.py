import json
import sys
import time
import urllib.parse

from land import HERE, MX, MY, get

REACH = 3000
ROOT = "https://maps.ottawa.ca/arcgis/rest/services/"
LAYERS = {
    "sidewalks": ("TopographicMapping/MapServer/5", "OBJECTID"),
    "pathways": ("TopographicMapping/MapServer/6", "OBJECTID"),
    "fences": ("TopographicMapping/MapServer/4", "OBJECTID,FEAT_NAME,YEAR"),
    "lights": (
        "Road_Information/MapServer/7",
        "OBJECTID,BRACKET_LEN,POLE_HEIGHT,POLE_TYPE,LIGHTS_NUM,HEAD_STYLE,STREET_NAM",
    ),
}


def pages(layer, fields):
    out = []
    while True:
        q = {
            "where": "1=1",
            "geometry": f"{MX - REACH},{MY - REACH},{MX + REACH},{MY + REACH}",
            "geometryType": "esriGeometryEnvelope",
            "inSR": 2959,
            "outSR": 2959,
            "outFields": fields,
            "orderByFields": "OBJECTID",
            "resultOffset": len(out),
            "resultRecordCount": 1000,
            "geometryPrecision": 2,
            "f": "json",
        }
        d = json.loads(get(ROOT + layer + "/query?" + urllib.parse.urlencode(q)))
        if "error" in d:
            sys.exit(f"{layer} {d['error']}")
        out += d["features"]
        if not d.get("exceededTransferLimit") and len(d["features"]) < 1000:
            return out
        time.sleep(0.5)


if __name__ == "__main__":
    for name, (layer, fields) in LAYERS.items():
        f = HERE / f"cache/city_{name}.json"
        if f.exists():
            print(name, "is there already")
            continue
        d = pages(layer, fields)
        f.write_text(json.dumps(d, separators=(",", ":")))
        print(name, len(d), f.stat().st_size // 1000, "kB")
