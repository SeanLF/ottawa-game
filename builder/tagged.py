import collections, json, math, osmium, numpy as np, shapely
from land import HERE, ROOT, local

SRC = str(ROOT / "grow/cache/region/ottawa.osm.pbf")
KEYS = (
    "barrier",
    "man_made",
    "amenity",
    "advertising",
    "tourism",
    "historic",
    "leisure",
    "emergency",
    "power",
    "street_cabinet",
    "telecom",
    "natural",
    "highway",
    "playground",
    "attraction",
    "memorial",
    "artwork_type",
    "traffic_sign",
    "entrance",
    "railway",
    "utility",
    "waterway",
    "golf",
)
B = (-75.76, 45.38, -75.64, 45.46)
n = collections.Counter()
long = collections.Counter()
out = []
for o in (
    osmium.FileProcessor(SRC, osmium.osm.NODE | osmium.osm.WAY)
    .with_locations()
    .with_filter(osmium.filter.KeyFilter(*KEYS))
):
    t = {k.k: k.v for k in o.tags}
    if o.is_node():
        g = [(o.lon, o.lat)]
    else:
        g = [(q.lon, q.lat) for q in o.nodes if q.location.valid()]
    if not g or not any(B[0] < x < B[2] and B[1] < y < B[3] for x, y in g):
        continue
    p = np.array(local(g))
    if not (np.abs(p) < 3000).all(1).any():
        continue
    m = float(np.hypot(*np.diff(p, axis=0).T).sum()) if len(p) > 1 else 0
    for k in KEYS:
        if k in t:
            n[k + "=" + t[k]] += 1
            long[k + "=" + t[k]] += m
    out.append(
        ((("n" if o.is_node() else "w") + str(o.id)), t, [[round(float(a), 2), round(float(b), 2)] for a, b in p])
    )
json.dump(out, open("cache/osm_all.json", "w"), separators=(",", ":"))
print(len(out))
print("barrier", [(k.split("=")[1], v, round(long[k])) for k, v in n.most_common() if k.startswith("barrier=")])
for q in KEYS[1:]:
    print(q, [(k.split("=", 1)[1], v) for k, v in n.most_common() if k.startswith(q + "=")][:46])
