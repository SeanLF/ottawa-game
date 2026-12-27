import collections
import os
import subprocess
import sys
import time
from concurrent.futures import ProcessPoolExecutor

import tile


def blocks(r):
    return sorted(
        {(i + a, j + b) for a, b in ((0, 0), (2, 5)) for i in range(-r, r + 1) for j in range(-r, r + 1)},
        key=lambda c: c[0] ** 2 + c[1] ** 2,
    )


def bare(c):
    tile.soil.bare(*c)
    return 0


def one(group):
    bad = 0
    for c in group:
        try:
            tile.build(*c)
        except Exception as e:
            bad += 1
            print(c, repr(e)[:160], flush=True)
    return bad


if __name__ == "__main__":
    t = time.time()
    cs = blocks(int(sys.argv[1]))
    tile.world()
    groups = collections.defaultdict(list)
    [groups[c[0] // 4, c[1] // 4].append(c) for c in cs]
    hands = int(os.environ.get("HANDS", "2"))
    with ProcessPoolExecutor(hands) as p:
        sum(p.map(bare, groups))
        tile.bridges.spans(p.map, hands)
        bad = sum(p.map(one, groups.values()))
    print(len(cs), "blocks", bad, "failed", round(time.time() - t), "s", flush=True)
    sys.exit(subprocess.call([sys.executable, "check.py"]) or bad > 0)
