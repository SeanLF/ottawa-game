"""Another wall for some buildings of a piece, without building the region again: the changed pieces become a new edition next to the old one, and a new index names it. python retouch.py <edition> <map number>:<model or glass>..."""

import gzip
import json
import sys

import numpy as np

from far import OUT
from squares import EDGE, GLASS, GLAZED, MODEL, UNIT, flat, link, wall_of

AT = ("wide", 0, -3)
SIDE = {"wide": 4096, "near": 2048}
WAS = "pieces.json"
WALLS = {"model": MODEL, "glass": GLAZED}


def number(r):
    d = ((r["sources"] or [{}])[0].get("record_id") or "").split("@")[0]
    return int(d[1:]) if d[:1] in "wr" and d[1:].isdigit() else None


def seed(own):
    return (np.array([abs(own) * 0.61803 % 1 * 97]).astype("<f4").view("<u2")).tolist()


def retouch(raw, entry, side, buildings, own_wall):
    """The same piece with the kind of wall changed where a building stands; rows are found by the building's seed and its place. A covered walk between two buildings is glass and flat, not a home."""
    a, b, lines, _, land, hard, houses = entry[:7]
    at = (side // 512) ** 2 * 2 + lines * 12 + land * 4 + hard * 8
    out = bytearray(raw)
    t = np.frombuffer(out, "<u2", houses * 12, at).reshape(-1, 12)
    X = a * side - EDGE + t[:, 0] / UNIT
    Y = b * side - EDGE + t[:, 1] / UNIT
    done = {}
    for own, c, area, (x0, y0, x1, y1) in buildings:
        s = seed(own)
        mine = np.flatnonzero(
            (t[:, 10] == s[0]) & (t[:, 11] == s[1]) & (X > x0 - 9) & (X < x1 + 9) & (Y > y0 - 9) & (Y < y1 + 9)
        )
        for q in mine:
            k = own_wall.get(own) or wall_of(c, area, t[q, 5] / 50, own, 0)
            keep = own in own_wall or k >= 10
            t[q, 8] = (t[q, 8] & 255) | (k << 8 if keep else t[q, 8] & 0xFF00)
            done[own] = done.get(own, 0) + keep
    for q in range(houses):
        if t[q, 8] >> 8 == 1 and link(t[q, 2] / 100, t[q, 3] / 100):
            t[q, 8] = (t[q, 8] & 255) | GLASS << 8
            t[q, 7] = 0
    return bytes(out), {k: v for k, v in done.items() if v}


def main(edition, own_wall):
    import shapely

    from sources import rows

    index = json.loads((OUT / WAS).read_text())
    kind, a, b = AT
    side = SIDE[kind]
    entry = next(e for e in index[kind] if e[:2] == [a, b])
    B = [
        (number(r), r.get("class") or "", g.area, g.bounds)
        for r in rows("building", a * side, b * side, (a + 1) * side, (b + 1) * side)
        for g in [shapely.transform(shapely.from_wkb(r["geometry"]), lambda c: flat()(c[:, 0], c[:, 1]))]
    ]
    raw, done = retouch(
        gzip.decompress((OUT / f"{kind}_{a}_{b}.bin").read_bytes()), entry, side, [r for r in B if r[0]], own_wall
    )
    (OUT / f"{kind}_{a}_{b}-{edition}.bin").write_bytes(gzip.compress(raw, 9, mtime=0))
    entry[11:] = [edition]
    (OUT / f"pieces-{edition}.json").write_text(json.dumps(index, separators=(",", ":")))
    print(
        len(done),
        "buildings,",
        sum(done.values()),
        "walls",
        [m for m in own_wall if m not in done] or "every named building found",
    )


if __name__ == "__main__":
    main(int(sys.argv[1]), {int(n): WALLS[w] for n, w in (a.split(":") for a in sys.argv[2:])})
