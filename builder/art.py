"""Every artwork, monument and memorial of the map within 3 km: name, artist, place, kind, height, whether it stands in our city, and where each fact is from. Height: from the map if it says one, else the laser scan of 2020 within a metre of the spot; "doubt" where trees or walls round it are as high, or where the work is younger than the scan. usage: art.py out.json <models json>..."""

import json
import math
import re
import sys

import numpy as np
import osmium

import landmarks as L
from home import ROOT
from land import MX, MY, to

SRC = str(ROOT / "grow/cache/region/ottawa.osm.pbf")


def wanted(t):
    return (
        t.get("tourism") == "artwork"
        or t.get("historic") in ("monument", "memorial")
        or t.get("man_made")
        in ("obelisk", "cross", "lighthouse", "mast", "tower", "chimney", "torii", "beacon", "maypole")
        and ("name" in t or t.get("man_made") in ("obelisk", "cross"))
    )


def rows():
    f = (
        osmium.FileProcessor(SRC, osmium.osm.NODE | osmium.osm.WAY)
        .with_locations()
        .with_filter(osmium.filter.KeyFilter("tourism", "historic", "man_made"))
    )
    for o in f:
        t = {k.k: k.v for k in o.tags}
        if not wanted(t):
            continue
        g = [(o.lon, o.lat)] if o.is_node() else [(q.lon, q.lat) for q in o.nodes if q.location.valid()]
        if not g:
            continue
        p = np.stack(to.transform(*np.array(g).T), 1) - [MX, MY]
        if np.abs(p).max() > 3000:
            continue
        yield ("n" if o.is_node() else "w") + str(o.id), t, p


def around(q, r0, r1):
    a = np.arange(-r1, r1 + 0.1, 0.5)
    u, v = [m.ravel() for m in np.meshgrid(a, a)]
    d = np.hypot(u, v)
    k = (d <= r1) & (d >= r0)
    x, y = q[0] + u[k], q[1] + v[k]
    return L.scan(x, y) - np.median(L.scan(x, y, 0))


def metres(said):
    """The map writes metres, or feet and inches as 14' or 6'4"."""
    feet = re.match(r"""(\d+)'(?:(\d+)")?$""", said.strip())
    plain = re.match(r"[\d.]+(?= ?m?$)", said.strip())
    return round(int(feet[1]) * 0.3048 + int(feet[2] or 0) * 0.0254, 1) if feet else float(plain[0]) if plain else None


def height(p, t):
    q = p.mean(0)
    said = metres(t.get("height", ""))
    reach = 1.0 if len(p) == 1 else max(1.5, float(np.hypot(*(p - q).T).max()))
    if said:
        return said, "map"
    high = float(np.percentile(around(q, 0, reach), 97))
    ring = around(q, reach + 1.5, reach + 5)
    year = re.search(r"\d{4}", t.get("start_date", ""))
    return round(high, 1), "doubt" if high < 0.4 or (ring > 0.7 * high).mean() > 0.12 or year and int(
        year[0]
    ) >= 2020 else "scan"


FORM = {
    "wall": ("mural", "graffiti", "mosaic", "relief", "painting", "street_art", "tilework", "azulejo"),
    "plaque": ("plaque", "blue_plaque", "bench", "stone", "ghost_bike", "stolperstein", "tree", "plate"),
}


def form(t):
    k = (t.get("artwork_type") or t.get("memorial") or t.get("memorial:type") or "").lower()
    return next((f for f, l in FORM.items() if any(w in k for w in l)), "figure")


def main():
    models = [m for f in sys.argv[2:] for m in (lambda d: d if isinstance(d, list) else d["rows"])(json.load(open(f)))]
    out = []
    for i, t, p in rows():
        q = p.mean(0)
        high, how = height(p, t)
        near = [
            (
                math.hypot(m.get("mx", m["x"]) - q[0], m.get("my", m["y"]) - q[1])
                / (max(9, m["r"]) if "by" in m else 9),
                m.get("name") or m.get("model"),
            )
            for m in models
        ]
        d, n = min(near)
        out.append(
            {
                "id": i,
                "name": t.get("name") or t.get("name:en") or t.get("inscription", "")[:60],
                "artist": t.get("artist_name") or t.get("artist"),
                "kind": t.get("artwork_type")
                or t.get("memorial")
                or t.get("historic")
                or t.get("man_made")
                or t.get("tourism"),
                "form": form(t),
                "x": round(float(q[0]), 1),
                "y": round(float(q[1]), 1),
                "high": high,
                "how": how,
                "made": t.get("start_date"),
                "material": t.get("material"),
                "stands": n if d < 1 else None,
                "source": "openstreetmap.org/" + ("node/" if i[0] == "n" else "way/") + i[1:],
            }
        )
    out.sort(key=lambda r: (r["form"] != "figure", -r["high"]))
    json.dump(out, open(sys.argv[1], "w"), ensure_ascii=False, indent=0)
    from collections import Counter

    print(len(out), Counter((r["form"], bool(r["stands"])) for r in out), Counter(r["how"] for r in out))


if __name__ == "__main__":
    main()
