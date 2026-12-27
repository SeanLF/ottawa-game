import collections
import csv
import json
import math
import os
import pathlib

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
M = WORKSHOP / "meta"
pos = json.load(open(WORKSHOP / "summer/pos.json"))
K = 111200
kx = K * math.cos(math.radians(45.42))
c = collections.defaultdict(list)
tot = collections.Counter()
cells = collections.Counter()
for k in ("database", "query"):
    seq = {r["key"]: r["sequence_key"] for r in csv.DictReader(open(M / f"{k}-seq_info.csv"))}
    for r in csv.DictReader(open(M / f"{k}-raw.csv")):
        la, lo = float(r["lat"]), float(r["lon"])
        cells[(round(la * K / 250), round(lo * kx / 250))] += 1
        d = (
            min(math.hypot((la - p[1]) * K, (lo - p[2]) * kx) for p in pos[::4])
            if abs(la - 45.4207) < 0.003 and abs(lo + 75.6967) < 0.004
            else 1e9
        )
        if d < 25:
            c[(seq[r["key"]], r["captured_at"])].append(round(float(r["ca"]) / 45) * 45 % 360)
print("this ride looks towards", collections.Counter(round(p[3] / 45) * 45 % 360 for p in pos).most_common(2))
for q, v in sorted(c.items(), key=lambda x: -len(x[1]))[:10]:
    print(q[1], len(v), dict(collections.Counter(v)))
print(
    "densest 250 m squares:", [(round(a * 250 / K, 4), round(b * 250 / kx, 4), n) for (a, b), n in cells.most_common(8)]
)
