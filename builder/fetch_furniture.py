import json
import sys
import urllib.parse
import urllib.request

from land import HERE, MX, MY, back

OUT = HERE / "cache/osm_furniture.json"
REACH = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
KEYS = {
    "amenity": "bench|lounger|waste_basket|waste_disposal|recycling|bicycle_parking|bicycle_rental|bicycle_repair_station|charging_station|parking_meter|drinking_water|fountain|post_box|vending_machine|clock|shelter|public_bookcase|table|telephone|give_box|cafe|restaurant|pub|bar|fast_food|ice_cream|food_court|biergarten|bbq|toilets|taxi|marketplace|stage|watering_place|parcel_locker|smoking_area",
    "leisure": "picnic_table|playground|outdoor_seating|firepit|fitness_station|bleachers|bandstand|dog_park|pitch|garden|bird_hide|hammock|park",
    "playground": ".",
    "outdoor_seating": ".",
    "emergency": "fire_hydrant|phone|life_ring|defibrillator",
    "barrier": "bollard|planter|block|jersey_barrier|cycle_barrier|flower_pot|log",
    "man_made": "planter|flagpole|street_cabinet|utility_pole|monitoring_station|obelisk|cross|telescope|water_tap|manhole|carpet_hanger|beacon",
    "tourism": "artwork|information|viewpoint|attraction|picnic_site",
    "historic": "memorial|monument|cannon|milestone|boundary_stone|wayside_cross|ship|anchor",
    "highway": "street_lamp|bus_stop|traffic_signals|speed_display|milestone|trailhead",
    "public_transport": "platform",
    "advertising": ".",
    "traffic_sign": ".",
    "entrance": ".",
    "shop": "kiosk|newsagent|bakery|coffee|ice_cream|books|florist|greengrocer|farm",
    "memorial": ".",
    "craft": "^$",
    "power": "street_cabinet",
}


def box(reach):
    at = [back.transform(MX + x, MY + y) for x in (-reach, reach) for y in (-reach, reach)]
    return min(p[1] for p in at), min(p[0] for p in at), max(p[1] for p in at), max(p[0] for p in at)


def ask(b):
    area = ",".join(f"{v:.6f}" for v in b)
    rows = "".join(
        f'nwr["{k}"{"" if v == "." else f"~{chr(34)}^({v})${chr(34)}"}]({area});' for k, v in KEYS.items() if v != "^$"
    )
    return f"[out:json][timeout:170];({rows});out tags geom;"


if __name__ == "__main__":
    if OUT.exists():
        sys.exit(f"{OUT} is there already")
    q = ask(box(REACH))
    print(q[:400])
    r = urllib.request.Request(
        "https://overpass-api.de/api/interpreter",
        data=urllib.parse.urlencode({"data": q}).encode(),
        headers={"User-Agent": "map-sketch/1.0"},
    )
    with urllib.request.urlopen(r, timeout=175) as f:
        raw = f.read()
    d = json.loads(raw)
    print(len(raw) // 1000, "kB", len(d["elements"]), d["osm3s"]["timestamp_osm_base"], d.get("remark"))
    OUT.write_bytes(raw)
