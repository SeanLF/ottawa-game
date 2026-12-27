import json
import sys
import urllib.parse
import urllib.request

from land import HERE, MX, MY, back

OUT = HERE / "cache/osm_inner.json"
REACH = 3000


def box(reach):
    at = [back.transform(MX + x, MY + y) for x in (-reach, reach) for y in (-reach, reach)]
    return min(p[1] for p in at), min(p[0] for p in at), max(p[1] for p in at), max(p[0] for p in at)


def ask(b):
    area = ",".join(f"{v:.6f}" for v in b)
    return f'[out:json][timeout:120];(way[highway]({area});way[railway~"^(tram|light_rail|rail)$"]({area});)->.w;.w out body geom;node(w.w)->.n;node.n[~"."~"."];out body;'


if __name__ == "__main__":
    if OUT.exists():
        sys.exit(f"{OUT} is there already")
    q = ask(box(REACH))
    print(q)
    r = urllib.request.Request(
        "https://overpass-api.de/api/interpreter",
        data=urllib.parse.urlencode({"data": q}).encode(),
        headers={"User-Agent": "map-sketch/1.0"},
    )
    with urllib.request.urlopen(r, timeout=110) as f:
        raw = f.read()
    d = json.loads(raw)
    print(len(raw) // 1000, "kB", len(d["elements"]), d["osm3s"]["timestamp_osm_base"])
    OUT.write_bytes(raw)
