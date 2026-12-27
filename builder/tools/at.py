import json
import math
import os
import pathlib
import sys

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
rows = json.load(open(WORKSHOP / "lanes/furniture-grow/cache/rows.json"))


def view(name, x, y, n=0, away=4.0, side=1.2, front=1):
    near = sorted((r for r in rows if r[0] == name), key=lambda r: math.hypot(r[1] - x, r[2] - y))[n]
    _, a, b, f, *_ = near
    f += 0 if front else math.pi
    cx = a + math.cos(f) * away - math.sin(f) * side
    cy = b + math.sin(f) * away + math.cos(f) * side
    return f"x={cx:.2f}&y={cy:.2f}&look={math.atan2(b - cy, a - cx):.3f}"


if __name__ == "__main__":
    for a in sys.argv[1:]:
        name, x, y, *more = a.split(",")
        print(view(name, float(x), float(y), *[float(v) if k else int(v) for k, v in enumerate(more)]))
