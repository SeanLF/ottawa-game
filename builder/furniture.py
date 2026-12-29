import collections
import json
import math
import os
import subprocess
import sys

import bridges
import covers
import numpy as np
import place
import shapely
import signals
from drives import drives
from land import CELL, HERE

import drawn

NAME = "furniture-11.json"
WAS = "furniture-7.json"
LINES = "fences-1.json"
KIT = HERE / "out/models/kit"
SEEN = ("name", "city", "see", "near", "looks", "tints", "wear", "size", "solid", "months", "rest", "glow", "light")


def kept(name, make):
    f = HERE / f"cache/{name}.json"
    if not f.exists() or name in sys.argv or "all" in sys.argv:
        k = HERE / f"cache/tmp_{name}_{os.getpid()}"
        k.write_text(json.dumps(make(), separators=(",", ":")))
        os.replace(k, f)
    return json.loads(f.read_text())


def shifted(new, old, at, to, built):
    poles, beams, heads = (list(new[k]) for k in ("poles", "beams", "heads"))
    have = {h[5] for h in heads}
    own = collections.defaultdict(list)
    arms = collections.defaultdict(list)
    kept_ = 0
    for h in old["heads"]:
        own[h[5]].append(h)
    for b in old["beams"]:
        arms[b[0]].append(b)
    for k, list_ in own.items():
        j = min(range(len(to)), key=lambda q: math.dist(to[q][:2], at[k][:2]))
        foot = sorted({h[0] for h in list_})
        if (
            math.dist(to[j][:2], at[k][:2]) > 5
            or j in have
            or any(drawn.of(*old["poles"][p][:2]) in built for p in foot)
        ):
            continue
        num = {p: len(poles) + n for n, p in enumerate(foot)}
        poles += [old["poles"][p] for p in foot]
        beams += [[num[p], *b[1:]] for p in foot for b in arms[p]]
        heads += [[num[h[0]], *h[1:5], j, *h[6:]] for h in list_]
        have.add(j)
        kept_ += 1
    print(kept_, "crossings outside the new blocks keep their signals")
    return {"poles": poles, "beams": beams, "heads": heads}


def still(rows, near, kinds):
    B, G, T = bridges.cover()
    foot, Ft, *_ = place.lines()
    K = {k["name"]: k for k in kinds}
    lamp = lambda r: K[r[0]].get("family") == "lamp"

    def solids(rows):
        return np.array(
            [
                (x, y, s * r[6], n)
                for n, r in enumerate(rows)
                for x, y, s in [
                    (r[1] + math.cos(r[3]) * a - math.sin(r[3]) * b, r[2] + math.sin(r[3]) * a + math.cos(r[3]) * b, s)
                    for a, b, s in K[r[0]]["solid"]
                ]
            ]
        ).reshape(-1, 4)

    A, N = solids(rows), solids(near)
    pts = shapely.points(A[:, :2])
    bad = set(A[Ft.query(pts, predicate="dwithin", distance=A[:, 2] + 0.25)[0], 3].astype(int))
    i, j = shapely.STRtree(shapely.points(N[:, :2])).query(pts, predicate="dwithin", distance=2.0)
    bad |= set(A[i[np.hypot(*(A[i, :2] - N[j, :2]).T) < A[i, 2] + N[j, 2] + 0.1], 3].astype(int))
    bad |= {
        n for n, r in enumerate(rows) if r[5] is None and len(T.query(shapely.Point(r[1:3]), predicate="intersects"))
    }
    L = shapely.STRtree(shapely.points([r[1:3] for r in near if lamp(r)]))
    mine = [n for n, r in enumerate(rows) if lamp(r)]
    bad |= {
        mine[k] for k in L.query(shapely.points([rows[n][1:3] for n in mine]), predicate="dwithin", distance=9.95)[0]
    }
    return [r for n, r in enumerate(rows) if n not in bad]


def full(rows, names):
    return [[names[r[0]], *r[1:5], r[5] if len(r) > 5 else None, r[6] if len(r) > 6 else 1.0, r[7:]] for r in rows]


def beyond(out, rows, kinds):
    import check_covers

    built = drawn.built()
    if built is None:
        return out
    old = json.loads((KIT / WAS).read_text())
    far = lambda name: tuple(map(int, name.split(","))) not in built
    index = {k["name"]: n for n, k in enumerate(out["kinds"])}
    names = [k["name"] for k in old["kinds"]]
    lids = {k: v for k, v in out["covers"].items() if not far(k)}
    seam = lambda x, y: any(drawn.of(x + a, y + b) in built for a in (-4, 4) for b in (-4, 4))
    had = [r for name, v in old["rows"].items() if far(name) for r in full(v, names) if r[0] in index]
    kept_ = still([r for r in had if not seam(*r[1:3])], rows, kinds) if had else []
    inside_ = set(place.within_others(kept_))
    kept_ = [r for n, r in enumerate(kept_) if n not in inside_]
    print(
        len(had) - len(kept_),
        "things outside the new blocks left out, because a new walking line, bridge or thing is there",
    )
    rows = packed([r for r in rows if not far(cell(r))] + kept_, index)
    B, G, T = bridges.cover()
    lined = drawn.crosswalks()
    lids |= {
        k: [
            c
            for c in v
            if not seam(*c[:2])
            and check_covers.wrong(*c[:2], c[3]) in ("", "no picture")
            and not len(lined.query(shapely.Point(c[:2]), predicate="dwithin", distance=0.5))
            and not len(T.query(shapely.Point(c[:2]), predicate="intersects"))
        ]
        for k, v in old["covers"].items()
        if far(k)
    }
    print(
        sum(map(len, rows.values())),
        "things,",
        sum(len(v) for k, v in rows.items() if far(k)),
        "of them outside the new blocks and unchanged",
    )
    return {
        **out,
        "rows": dict(sorted(rows.items())),
        "covers": dict(sorted(lids.items())),
        "signals": shifted(
            out["signals"],
            old["signals"],
            json.loads((HERE / "cache/drives_4.json").read_text())["lights"],
            json.loads(drives())["lights"],
            built,
        ),
    }


def cell(r):
    return f"{int(r[1] // CELL)},{int(r[2] // CELL)}"


def packed(rows, index):
    blocks = collections.defaultdict(list)
    for r in rows:
        name, x, y, face, seed, z, size, words = r
        blocks[cell(r)].append(
            [index[name], x, y, face, seed] + ([] if z is None and size == 1 and not words else [z, size, *words])
        )
    return dict(sorted(blocks.items()))


def write():
    lights = kept("signals", signals.signals)
    kinds = place.kinds()
    index = {k["name"]: n for n, k in enumerate(kinds)}
    rows = [r for r in kept("rows", place.rows) if r[0] in index]
    twice = place.within_others(rows)
    rows = [r for n, r in enumerate(rows) if n not in twice]
    print(len(twice), "left out, the placed layer has them")
    out = {
        "pack": json.loads((KIT / "furniture-pack.json").read_text())["file"],
        "signals": lights,
        "kinds": [{q: k[q] for q in SEEN if q in k} for k in kinds],
        "rows": packed(rows, index),
    } | (
        {"covers": covers.blocks(kept("covers", covers.rows))}
        if "covers" in sys.argv or (HERE / "cache/covers.json").exists()
        else {}
    )
    subprocess.run(
        ["node", str(HERE.parent / "tools/item-kinds.ts")], input=json.dumps(out["kinds"]), text=True, check=True
    )
    out = beyond(out, rows, kinds)
    k = KIT / f"tmp_{os.getpid()}"
    k.write_text(json.dumps(out, separators=(",", ":")))
    os.replace(k, KIT / NAME)
    print(sum(map(len, out["rows"].values())), "things", (KIT / NAME).stat().st_size // 1000, "kB")


if __name__ == "__main__":
    write()
