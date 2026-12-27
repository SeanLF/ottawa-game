"""The City of Ottawa's own list of its trees: 300,000 trunks with species and width. Contains information licensed under the Open Government Licence - City of Ottawa."""

import csv
import json
import pathlib
import sys
import time
import urllib.parse
import urllib.request

HOME = pathlib.Path(__file__).resolve().parent / "cache/region/trees.csv"
LAYER = "https://maps.ottawa.ca/arcgis/rest/services/Forestry/MapServer/0/query"


def page(after):
    """The thousand trees that follow a number: number, x, y, species, width in centimetres."""
    ask = urllib.parse.urlencode(
        {
            "where": f"OBJECTID>{after}",
            "orderByFields": "OBJECTID",
            "outFields": "OBJECTID,SPECIES,DBH",
            "outSR": 2959,
            "geometryPrecision": 1,
            "resultRecordCount": 1000,
            "f": "json",
        }
    )
    got = json.loads(
        urllib.request.urlopen(
            urllib.request.Request(f"{LAYER}?{ask}", headers={"User-Agent": "map-sketch/1.0"}), timeout=60
        ).read()
    )
    if "features" not in got:
        raise RuntimeError(str(got)[:200])
    return [
        (a["OBJECTID"], f["geometry"]["x"], f["geometry"]["y"], a["SPECIES"] or "", a["DBH"] or 0)
        for f in got["features"]
        if f.get("geometry")
        for a in [f["attributes"]]
    ], got.get("exceededTransferLimit", False)


def fetch(seconds):
    """Goes on where the file ends, one question at a time; says whether anything is left."""
    last = 0
    if HOME.exists():
        with HOME.open() as f:
            for row in csv.reader(f):
                last = int(row[0])
    until = time.time() + seconds
    more = True
    while more and time.time() < until:
        rows, more = page(last)
        if not rows:
            break
        with HOME.open("a", newline="") as f:
            csv.writer(f).writerows(rows)
        last = rows[-1][0]
        time.sleep(0.5)
    return more, last


if __name__ == "__main__":
    more, last = fetch(float(sys.argv[1]))
    print("more" if more else "done", last)
