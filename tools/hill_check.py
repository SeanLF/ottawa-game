import json
import pathlib
import sys

import numpy as np
import shapely
from scipy.spatial import cKDTree

sys.path.append(str(pathlib.Path(__file__).parent))
import hill
from scantrees import HILL, Blocks, floats

FREE = {"ground", "trees", "sort", "shrubs", "things"}


def fields(was, now):
    bad = [f"field {k}" for k in set(was) | set(now) if k not in FREE and was.get(k) != now.get(k)]
    a, b = hill.things(was), hill.things(now)
    if a.shape != b.shape or a[:, [0, 1, 3, 4, 5, 6]].tobytes() != b[:, [0, 1, 3, 4, 5, 6]].tobytes():
        return bad + ["things differ in more than height"]
    g, h = (floats(d["ground"]).reshape(65, 65) for d in (was, now))
    for p, q in zip(a, b):
        if p[2] == q[2]:
            continue
        c, r = (int(np.clip((p[k] - was["ij"[k]] * 128) // 2, 0, 63)) for k in (0, 1))
        if np.array_equal(g[r : r + 2, c : c + 2], h[r : r + 2, c : c + 2]):
            bad.append(f"thing moved over still ground at {p[0]:.0f},{p[1]:.0f}")
    return bad


def margins(nodes, paved, built, laid):
    """Changed ground nodes against the margins: points of paint and buildings, and laid outlines."""
    bad = []
    if not len(nodes):
        return bad
    for name, points, reach in (("paving", paved, 3.0), ("a building", built, 3.0)):
        if len(points) and (n := int((cKDTree(points).query(nodes)[0] <= reach).sum())):
            bad.append(f"{n} ground nodes within {reach:g} m of {name}")
    for shape in laid:
        if n := int(shapely.dwithin(shape, shapely.points(nodes), 12.0).sum()):
            bad.append(f"{n} ground nodes within 12 m of a laid outline")
    return bad


def standing(trees, paved, lanes, things, laid):
    """Trees that break the rule: on paint, by a lane, or by a placed or laid thing."""
    if not len(trees):
        return []
    bad = []
    for name, points, reach in (("paving", paved, 1.0), ("a lane", lanes, 2.5), ("a placed thing", things, 3.0)):
        if len(points) and (n := int((cKDTree(points).query(trees)[0] < reach).sum())):
            bad.append(f"{n} trees within {reach:g} m of {name}")
    for shape in laid:
        if n := int(shapely.dwithin(shape, shapely.points(trees), 3.0).sum()):
            bad.append(f"{n} trees within 3 m of a laid outline")
    return bad


def main(grow, originals, out, src):
    grow, originals, out, src = (pathlib.Path(p) for p in (grow, originals, out, src))
    was = Blocks(grow, originals)
    bad = []
    paved = []
    built = []
    things = []
    nodes = {}
    trees = []
    if not list((out / "blocks").glob("*.json")):
        bad.append("no built blocks")
    area = shapely.Polygon(HILL)
    shapely.prepare(area)
    laid = [shapely.Polygon(s) for s in hill.laid(src)]
    for i, j in hill.keys(was):
        d = was(i, j)["d"]
        name = was.path(i, j).name
        made = out / "blocks" / name
        now = json.loads(made.read_text()) if made.exists() else d
        for m, list_, step in ((hill.painted(d), paved, 0.5), (was(i, j)["solid"] > 0, built, 1.0)):
            r, c = np.nonzero(m)
            list_.append(np.c_[i * 128 + (c + 0.5) * step, j * 128 + (r + 0.5) * step])
        things += hill.things(d)[:, :2].tolist()
        bad += [f"{name}: {b}" for b in fields({**d, "i": i, "j": j}, {**now, "i": i, "j": j})]
        g, h = (floats(x["ground"]).reshape(65, 65) for x in (d, now))
        r, c = np.nonzero((g != h) & ~(np.isnan(g) & np.isnan(h)))
        for x, y in zip(i * 128 + c * 2.0, j * 128 + r * 2.0):
            nodes[x, y] = 1
        old = {t.tobytes() for t in floats(d["trees"]).reshape(-1, 6)}
        for t in floats(now["trees"]).reshape(-1, 6):
            if t[5] < 0.5 and (t.tobytes() not in old or area.contains(shapely.Point(t[:2]))):
                trees.append(t[:2])
    things += [
        [r["x"], r["y"]]
        for r in json.loads((src / "place/street/props/prop-rows.json").read_text())
        if r["world"] in ("today", "both")
    ]
    lanes = []
    for w in json.loads((grow / "cache/city/drives.json").read_text())["ways"]:
        line = shapely.LineString(np.array(w[9:], float).reshape(-1, 2))
        if line.intersects(shapely.box(hill.X0, hill.Y0, hill.X1, hill.Y1)):
            lanes += shapely.get_coordinates(shapely.segmentize(line, 0.25)).tolist()
    paved, built = np.vstack(paved), np.vstack(built)
    bad += margins(np.array(list(nodes)), paved, built, laid) + standing(
        np.array(trees), paved, np.array(lanes), np.array(things), laid
    )
    print(f"{len(nodes)} ground nodes changed, {len(trees)} trees checked")
    for b in bad:
        print("FAIL", b)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:5]))
