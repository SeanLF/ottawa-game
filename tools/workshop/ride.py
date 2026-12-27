import collections
import csv
import json
import math


def far(a, b, lat, lon):
    return math.hypot((a - lat) * 111200, (b - lon) * 111200 * math.cos(math.radians(lat)))


M = "/Users/sean/Developer/ottawa-workshop/meta/"
rides = collections.defaultdict(list)
for k in ("database", "query"):
    seq = {r["key"]: r for r in csv.DictReader(open(f"{M}{k}-seq_info.csv"))}
    for r in csv.DictReader(open(f"{M}{k}-raw.csv")):
        s = seq[r["key"]]
        rides[s["sequence_key"]].append(
            (int(s["frame_number"]), r["key"], float(r["lat"]), float(r["lon"]), float(r["ca"]), r["captured_at"], k)
        )
near = sorted(((sum(far(p[2], p[3], 45.4180, -75.6975) < 400 for p in v), q) for q, v in rides.items()), reverse=True)[
    :6
]
for n, q in near:
    v = sorted(rides[q])
    d = [far(a[2], a[3], b[2], b[3]) for a, b in zip(v, v[1:])]
    print(
        q,
        n,
        "near of",
        len(v),
        v[0][5],
        "step median",
        round(sorted(d)[len(d) // 2], 1),
        "m, max",
        round(max(d), 1),
        "from",
        v[0][2:4],
        "to",
        v[-1][2:4],
    )
json.dump({q: sorted(rides[q]) for _, q in near}, open("/Users/sean/Developer/ottawa-workshop/bank/rides.json", "w"))
