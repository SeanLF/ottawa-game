import json

import numpy as np

from land import HERE

d = json.load(open(HERE / "cache/bridges9.json"))["decks"]
seen = set()
for b in d:
    for r in b["roads"]:
        l = np.array(r["line"])
        s = np.hypot(*np.diff(l[:, :2], axis=0).T)
        g = abs(np.diff(l[:, 2])) / np.maximum(s, 1.0)
        key = (b["name"], tuple(np.round(l[0, :2] / 8)))
        if len(g) and g.max() > 0.16 and key not in seen:
            seen.add(key)
            print(
                b["name"][:26],
                r["way"],
                np.round(l[0, :2]).tolist(),
                "steepest",
                round(float(g.max()), 2),
                "rise",
                round(float(np.ptp(l[:, 2])), 1),
                "deck area",
                round(sum(1 for _ in b["t"]) / 3),
            )
