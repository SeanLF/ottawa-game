import json
import os
import pathlib
import sys

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")

rows = [json.loads(l) for l in (WORKSHOP / "grow/cache/perf.jsonl").read_text().splitlines()]
rows = [r for r in rows if not r["still"] or "--all" in sys.argv][
    -int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else -12 :
]
for r in rows:
    print(
        r["at"][11:19],
        r["browser"],
        r["size"],
        f"x{r['sharp']:.2f}",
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
