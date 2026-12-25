"""Groomed ski trails of the region from OpenStreetMap (piste:type=nordic with grooming), as lines in our own metres."""
import json, pathlib
import numpy as np
import osmium
from region import KEEP, sides

STEP, OUT = 6.0, pathlib.Path(__file__).parent / "page/models/pistes.json"

def main():
    ways = []
    for o in osmium.FileProcessor(str(KEEP / "ottawa.osm.pbf"), osmium.osm.NODE | osmium.osm.WAY).with_locations().with_filter(osmium.filter.KeyFilter("piste:type").enable_for(osmium.osm.WAY)):
        groomed = o.tags.get("piste:grooming", "") if o.is_way() else ""
        if not o.is_way() or "nordic" not in o.tags.get("piste:type", "") or not ("classic" in groomed or "skating" in groomed): continue
        q = [(n.lon, n.lat) for n in o.nodes if n.location.valid()]
        if len(q) > 1: ways.append((int("classic" in groomed) + 2 * int("skating" in groomed), q, o.tags.get("piste:name") or o.tags.get("name") or ""))
    size = [len(w[1]) for w in ways]; x, y = sides(*np.concatenate([np.array(w[1]) for w in ways]).T); at = np.r_[0, np.cumsum(size)]; out, long = [], 0
    for k, (kind, _, name) in enumerate(ways):
        p = np.c_[x[at[k]:at[k + 1]], y[at[k]:at[k + 1]]]; far = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; long += far[-1]
        if far[-1] < 3: continue
        s = np.linspace(0, far[-1], max(2, round(far[-1] / STEP) + 1)); q = np.c_[np.interp(s, far, p[:, 0]), np.interp(s, far, p[:, 1])]
        for _ in range(2): q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
        d = np.round(q * 10).astype(int); out.append([kind, *d[0].tolist(), *np.diff(d, axis=0).reshape(-1).tolist()])
    OUT.write_text(json.dumps(out, separators=(",", ":"))); print(len(out), "trails", round(long / 1000, 1), "km", round(OUT.stat().st_size / 1e3), "KB"); near = [(round(float(np.hypot(*np.array(o[1:3]) / 10)) / 1000, 2), o[0], [v / 10 for v in o[1:3]]) for o in out]; print(sorted(near)[:12])

if __name__ == "__main__": main()
