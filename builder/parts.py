"""Every building within REACH that has mapped parts, in local metres, with what the laser scan measured: sh py.sh parts.py /full/path/out.json"""

import collections
import json
import math
import sys

import numpy as np
import shapely
from land import CHUNK, HERE, MX, MY, PAD, heights, number, to

REACH = 3000
ALONE = {
    68588664,
    68588510,
    68588512,
    264390493,
    68588529,
    68588589,
}  # City Hall and its old school, the Mint, Christ Church Cathedral, the Court House, the Drill Hall: no mapped parts, so their outline is one part and the rest is traced by hand


def ov(n):
    return json.loads((HERE / f"cache/ov_{n}.geojson").read_text())["features"]


def flat(f):
    return shapely.transform(
        shapely.from_geojson(json.dumps(f["geometry"])),
        lambda p: np.stack(to.transform(p[:, 0], p[:, 1]), 1) - [MX, MY],
    )


def scan(g, which):
    x0, y0, x1, y1 = np.floor(g.buffer(-0.8).bounds if not g.buffer(-0.8).is_empty else g.bounds)
    X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    q = g.buffer(-0.8)
    q = q if not q.is_empty else g
    keep = shapely.contains_xy(q, X, Y)
    X, Y = (X[keep], Y[keep]) if keep.any() else (np.array([g.centroid.x]), np.array([g.centroid.y]))
    out = np.zeros(len(X))
    a, b = np.floor(X / CHUNK).astype(int), np.floor(Y / CHUNK).astype(int)
    for i, j in set(zip(a.tolist(), b.tolist())):
        s = (a == i) & (b == j)
        out[s] = heights(i, j)[which][(Y[s] - j * CHUNK + PAD).astype(int), (X[s] - i * CHUNK + PAD).astype(int)]
    return out


KEEP = {
    "height": "height",
    "min_height": "min",
    "num_floors": "floors",
    "roof_shape": "shape",
    "roof_height": "rise",
    "roof_direction": "way",
    "roof_orientation": "along",
    "roof_material": "roof",
    "facade_material": "wall",
    "roof_color": "roofTone",
    "facade_color": "wallTone",
}


def main():
    B = {f["id"]: f for f in ov("building")}
    by = collections.defaultdict(list)
    for f in ov("building_part"):
        by[f["properties"]["building_id"]].append(f)
    for b, f in B.items():
        if number(f) in ALONE and b not in by:
            by[b] = [f]
    out = []
    for b, l in by.items():
        if b not in B:
            continue
        g = [flat(f) for f in l]
        u = shapely.unary_union(g)
        c = u.centroid
        if math.hypot(c.x, c.y) > REACH:
            continue
        rim = u.buffer(4).difference(u.buffer(1))
        base = float(np.median(scan(rim, 0)))
        parts = []
        for f, q in zip(l, g):
            p = f["properties"]
            top = scan(q, 1) - base
            for piece in getattr(q, "geoms", [q]):
                piece = shapely.geometry.polygon.orient(piece)
                ring = lambda r: np.round(np.array(r.coords)[:-1], 2).tolist()
                parts.append(
                    {
                        "ring": ring(piece.exterior),
                        "holes": [ring(h) for h in piece.interiors],
                        **{v: p[k] for k, v in KEEP.items() if p.get(k) is not None},
                        "measured": [round(float(v), 1) for v in np.percentile(top, [10, 50, 90])],
                    }
                )
        out.append(
            {
                "own": number(B[b]),
                "name": (B[b]["properties"].get("names") or {}).get("primary"),
                "x": round(c.x, 1),
                "y": round(c.y, 1),
                "base": round(base, 2),
                "parts": parts,
            }
        )
    out.sort(key=lambda r: -len(r["parts"]))
    open(sys.argv[1], "w").write(json.dumps(out))
    print(len(out), "buildings", sum(len(r["parts"]) for r in out), "parts")
    for r in out[:4]:
        print(r["name"], r["own"], r["base"], r["parts"][0])


if __name__ == "__main__":
    main()
