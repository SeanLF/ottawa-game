import json

from home import HERE
from land import world


def names():
    f = HERE / "cache/names.json"
    if not f.exists():
        P, T, L, Lt, W, Wt = world()
        f.write_text(
            json.dumps(
                [
                    [t["name"], [round(v, 1) for p in l.simplify(1.5).coords for v in p]]
                    for l, t in L
                    if t.get("name")
                    and l.length > 15
                    and abs(l.centroid.x) < 2700
                    and abs(l.centroid.y) < 3000
                    and t["highway"] not in ("steps", "service")
                ]
            )
        )
    return f.read_bytes()
