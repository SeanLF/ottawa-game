import json

import numpy as np

import indoor

b = json.loads(indoor.indoor())["buildings"][0]
for l in b["links"]:
    print({k: v for k, v in l.items() if k != "box"})
for e in b["entrances"]:
    print(e)
for l in b["levels"]:
    print(
        l["level"],
        "voids",
        [
            (
                np.round(np.mean(v["outer"] if isinstance(v, dict) else v, 0)),
                len(v["outer"] if isinstance(v, dict) else v),
            )
            for v in l["voids"]
        ],
        "walks",
        sum(len(w["line"] if isinstance(w, dict) else w) for w in l["walks"]),
        json.dumps(l["walks"][0])[:160],
        "walls",
        json.dumps(l["walls"])[:200],
    )
