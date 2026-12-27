import hashlib
import json
import sys
import time

from land import HERE, ROOT

import drawn

F = HERE / f"cache/built_{drawn.VERSION}.json"
SOURCES = ("st1_drives.json", "st1_walks.json", "streets.json")


def files():
    return sorted((ROOT / "grow/cache").glob(f"{drawn.VERSION}_*_*.json"))


def stamp(cells):
    return hashlib.sha1(
        "".join(
            f"{i},{j},{(ROOT / f'grow/cache/{drawn.VERSION}_{i}_{j}.json').stat().st_mtime_ns if (ROOT / f'grow/cache/{drawn.VERSION}_{i}_{j}.json').exists() else 0};"
            for i, j in cells
        ).encode()
        + "".join(
            str((HERE / "cache" / n).stat().st_mtime_ns) for n in SOURCES if (HERE / "cache" / n).exists()
        ).encode()
    ).hexdigest()


if __name__ == "__main__":
    if sys.argv[1] == "start":
        f = files()
        quiet = time.time() - max(q.stat().st_mtime for q in f)
        cells = [tuple(map(int, q.stem.split("_")[1:])) for q in f]
        if quiet < 60:
            sys.exit(f"blocks were written {quiet:.0f} s ago: wait until they stand")
        F.write_text(json.dumps(cells))
        F.with_suffix(".txt").write_text(stamp(cells))
        print(len(cells), "blocks, last written", round(quiet), "s ago")
    elif stamp(json.loads(F.read_text())) != F.with_suffix(".txt").read_text():
        sys.exit("blocks or streets changed during the run: do not use this result")
    else:
        print("no block changed during the run")
