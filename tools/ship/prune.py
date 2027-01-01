"""prune.py <dist> [--go]: removes builds older than a day from <dist>/assets, except files that a page or a kept file still names."""

import os
import re
import sys
import time

dist, go = sys.argv[1], "--go" in sys.argv
NAME = re.compile(rb"[A-Za-z0-9_~.-]{10,}")
assets = os.path.join(dist, "assets")
now = time.time()
files = {f: os.stat(os.path.join(assets, f)) for f in os.listdir(assets) if os.path.isfile(os.path.join(assets, f))}


def names(path):
    with open(path, "rb") as f:
        return {n for m in set(NAME.findall(f.read())) for n in (m.decode().strip("."), m.decode().strip(".") + ".map")}


keep = {f for f, s in files.items() if now - s.st_mtime < 86400}
todo = [os.path.join(assets, f) for f in keep if f.endswith((".js", ".css"))]
for d, subs, fs in os.walk(dist):
    if d == dist:
        subs[:] = [s for s in subs if s == "bare"]
    todo += [os.path.join(d, f) for f in fs if f.endswith((".html", ".js", ".css"))]
assert any(p.endswith("index.html") for p in todo)
while todo:
    for n in names(todo.pop()) & files.keys() - keep:
        keep.add(n)
        if n.endswith((".js", ".css")):
            todo.append(os.path.join(assets, n))
gone = files.keys() - keep
if go:
    for f in gone:
        os.remove(os.path.join(assets, f))
print(
    f"{'removed' if go else 'would remove'} {len(gone)} files, {sum(files[f].st_size for f in gone) / 1e9:.2f} GB; kept {len(keep)}"
)
