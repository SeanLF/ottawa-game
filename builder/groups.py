import json
import time
import urllib.parse
import urllib.request

BOX = "45.395,-75.735,45.448,-75.660"
Q = f'[out:json][timeout:90];(relation["building"]({BOX});way["building:part"]({BOX});relation["building:part"]({BOX});relation["natural"="water"]({BOX});relation["waterway"="riverbank"]({BOX}););out geom;'
for u in (
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
):
    t = time.time()
    try:
        r = urllib.request.Request(
            u, data=urllib.parse.urlencode({"data": Q}).encode(), headers={"User-Agent": "map-sketch/1.0"}
        )
        d = urllib.request.urlopen(r, timeout=55).read()
        j = json.loads(d)
        open("cache/groups.json", "wb").write(d)
        print(u, len(j["elements"]), round(time.time() - t, 1), "s")
        break
    except Exception as e:
        print(u, repr(e)[:160], round(time.time() - t, 1), "s")
