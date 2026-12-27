import collections
import json
import re

from home import HERE
from land import MX, MY, to

KINDS = {
    "ST": "Street",
    "AVE": "Avenue",
    "RD": "Road",
    "DR": "Drive",
    "CRES": "Crescent",
    "CRT": "Court",
    "CT": "Court",
    "PL": "Place",
    "LANE": "Lane",
    "LN": "Lane",
    "PVT": "Private",
    "PRIV": "Private",
    "BLVD": "Boulevard",
    "TERR": "Terrace",
    "TER": "Terrace",
    "SQ": "Square",
    "PKY": "Parkway",
    "PKWY": "Parkway",
    "WAY": "Way",
    "CIR": "Circle",
    "GDNS": "Gardens",
    "GRV": "Grove",
    "HTS": "Heights",
    "PK": "Park",
    "ROW": "Row",
    "WALK": "Walk",
    "BRDG": "Bridge",
    "CRCL": "Circle",
}
SIDES = {
    "N": "North",
    "S": "South",
    "E": "East",
    "W": "West",
    "NORTH": "North",
    "SOUTH": "South",
    "EAST": "East",
    "WEST": "West",
}


def tidy(s):
    w = s.split()
    side = SIDES.get(w[-1].upper()) if len(w) > 1 and w[-1].isupper() else None
    w = w[:-1] if side else w
    if len(w) > 1 and w[-1].upper() in KINDS and w[-1].isupper():
        w[-1] = KINDS[w[-1].upper()]
    return " ".join(w + ([side] if side else []))


def build():
    out = collections.defaultdict(dict)
    for f in json.loads((HERE / "cache/ov_address.geojson").read_text())["features"]:
        p = f["properties"]
        s, n = p.get("street"), p.get("number")
        if not s or not n:
            continue
        x, y = to.transform(*f["geometry"]["coordinates"][:2])
        out[tidy(s)].setdefault(n.upper(), (round(x - MX), round(y - MY)))
    key = lambda n: (int(re.match(r"\d+", n)[0]) if re.match(r"\d+", n) else 0, n)
    rows = [[s, [v for n in sorted(d, key=key) for v in (n, *d[n])]] for s, d in sorted(out.items())]
    f = HERE / "page/models/addresses.json"
    f.write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
    return rows


if __name__ == "__main__":
    r = build()
    print(
        len(r),
        "streets",
        sum(len(a[1]) // 3 for a in r),
        "addresses",
        (HERE / "page/models/addresses.json").stat().st_size // 1000,
        "KB",
    )
    print([a[0] for a in r][::60])
    d = dict((a[0].lower(), a[1]) for a in r)["maclaren street"]
    k = d.index("287")
    print(d[k : k + 3])
