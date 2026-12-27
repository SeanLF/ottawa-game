import json
import pathlib
import sys

rows = [
    json.loads(l) for l in (pathlib.Path(__file__).parent.parent / "grow/cache/perf.jsonl").read_text().splitlines()
]
rows = [r for r in rows if not r["still"] or "--all" in sys.argv][
    -int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else -12 :
]
for r in rows:
    print(
        r["at"][11:19],
        r["browser"],
        r["size"],
        "x%.2f" % r["sharp"],
        (r["x"], r["y"], r["lift"]),
        "solarpunk" if r["dream"] else "today",
        "fps",
        r["fps"],
        "frame",
        *r["frame"].values(),
        "| chip",
        r["chip"],
        "| script",
        {k: v for k, v in r["script"].items()},
        "| shadows",
        r["shadows"],
        "calls",
        r["calls"],
        "tri %.1fM" % (r["triangles"] / 1e6),
        "| slow",
        [s["most"] for s in r["slow"][:2]],
    )
