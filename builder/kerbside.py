"""What really stands along the streets of the region, for the ground near him: trees one by one, lamps, benches, mailboxes, playgrounds, mapped fences and hedges. One small file per 2 km piece, in cells of 128 m; what follows from a house by rule (garage door, parked car, shrubs) is not here but in the page."""

import csv
import gzip
import json
import math
import sys
import time

import numpy as np

from far import OUT
from region import KEEP

SIDE, CELL, FINE = 2048, 128, 16
EDITION = 1
TREES = ("maple", "oak", "linden", "locust", "elm", "birch", "spruce", "willow", "bloom")
FAMILY = {
    "maple": "Maple Sycamore Tulip-tree Mulberry Various Other Unknown Dogwood",
    "oak": "Oak Walnut Butternut Hickory Beech Buckeye Horsechestnut Catalpa",
    "linden": "Linden Basswood Ginkgo Katsura Hazel Ironwood Alder Homestead",
    "locust": "Locust Coffeetree Ash Yellowwood Hoptree Amur Mountain False",
    "elm": "Elm Hackberry",
    "birch": "Birch Aspen Poplar Cottonwood Swedish",
    "spruce": "Spruce Pine Fir Cedar Larch Hemlock Yew Juniper Dawn",
    "willow": "Willow Olive",
    "bloom": "Lilac Crabapple Serviceberry Cherry Apple Pear Ornamental Hawthorn Magnolia Redbud Almond Plum Flowering Thornless Nannyberry Elderberry Honeysuckle Staghorn Goldenchain Alternate-leaved",
}
KIND = {w.lower(): k for k, l in FAMILY.items() for w in l.split()}
LATIN = {
    "acer": "maple",
    "quercus": "oak",
    "tilia": "linden",
    "gleditsia": "locust",
    "fraxinus": "locust",
    "ulmus": "elm",
    "celtis": "elm",
    "betula": "birch",
    "populus": "birch",
    "picea": "spruce",
    "pinus": "spruce",
    "abies": "spruce",
    "thuja": "spruce",
    "larix": "spruce",
    "salix": "willow",
    "malus": "bloom",
    "syringa": "bloom",
    "prunus": "bloom",
    "amelanchier": "bloom",
    "pyrus": "bloom",
}
SMALL = {"amur", "lilac", "serviceberry", "crabapple"}
STANDS = (
    "lamp_cobra",
    "lamp_town",
    "bench",
    "picnic",
    "bin",
    "post",
    "hydrant",
    "stop_sign",
    "shelter",
    "hoop",
    "books",
    "water",
    "flag",
    "board",
    "swing",
    "slide",
    "climber",
    "springer",
    "sandbox",
    "stand",
    "repair",
    "charger",
    "sorting",
)
LINES = ("fence", "hedge")
NAMES = (*TREES, *STANDS, *LINES)
CODE = {n: k for k, n in enumerate(NAMES)}
MAPPED = {
    "amenity=bench": "bench",
    "amenity=lounger": "bench",
    "amenity=waste_basket": "bin",
    "amenity=post_box": "post",
    "amenity=shelter": None,
    "amenity=bicycle_parking": "hoop",
    "amenity=public_bookcase": "books",
    "amenity=drinking_water": "water",
    "amenity=charging_station": "charger",
    "amenity=recycling": "sorting",
    "emergency=fire_hydrant": "hydrant",
    "leisure=picnic_table": "picnic",
    "leisure=bleachers": "stand",
    "man_made=flagpole": "flag",
    "playground=swing": "swing",
    "playground=slide": "slide",
    "playground=climbingframe": "climber",
    "playground=structure": "climber",
    "playground=springy": "springer",
    "playground=sandpit": "sandbox",
    "playground=seesaw": "springer",
    "playground=basketswing": "swing",
}
PLAY = (("climber", 0, 0), ("swing", 9, 3), ("slide", -7, 5), ("springer", 4, -7), ("bench", -9, -6), ("bin", -11, -4))


def grown(cm, kind, small=False):
    """How high and wide a town tree of this trunk is, in metres."""
    cm = min(cm or 12, 110)
    high = 2.2 + 17 * (1 - math.exp(-0.028 * cm))
    wide = min(13.0, 1.6 + 0.16 * cm)
    if kind == "spruce":
        high, wide = 2 + 20 * (1 - math.exp(-0.03 * cm)), min(7.5, 1.4 + 0.1 * cm)
    if kind == "bloom" or small:
        high, wide = 2 + 5.2 * (1 - math.exp(-0.05 * cm)), min(6.5, 1.4 + 0.17 * cm)
    return high, wide


def species(name):
    words = name.lower().replace("/", " ").split()
    return KIND.get(words[0] if words else "", "maple"), bool(SMALL & set(words))


def listed():
    """The City's own trees: x, y, kind, height, width; and its hedges, which it lists as a start and an end."""
    from land import MX, MY

    rows = [r for r in csv.reader((KEEP / "trees.csv").open())]
    at = np.array([(float(r[1]) - MX, float(r[2]) - MY) for r in rows])
    out = []
    ends = {"Hedge Start": [], "Hedge End": []}
    for r, (x, y) in zip(rows, at.tolist()):
        if r[3] in ends:
            ends[r[3]].append((x, y))
            continue
        kind, small = species(r[3])
        out.append((x, y, kind, *grown(int(r[4]), kind, small)))
    A, B = np.array(ends["Hedge Start"]).reshape(-1, 2), np.array(ends["Hedge End"]).reshape(-1, 2)
    hedges = []
    if len(A) and len(B):
        from scipy.spatial import cKDTree

        d, k = cKDTree(B).query(A, distance_upper_bound=45)
        back = cKDTree(A).query(B[np.minimum(k, len(B) - 1)])[1]
        hedges = [(*A[n], *B[k[n]]) for n in range(len(A)) if d[n] < 45 and d[n] > 1.5 and back[n] == n]
    return out, hedges


def number(v):
    try:
        return float(str(v).split()[0].replace("m", ""))
    except (ValueError, IndexError):
        return 0.0


def mapped():
    import pyarrow.parquet as pq

    for r in pq.read_table(KEEP / "things.parquet").to_pylist():
        yield r["what"], r["way"], np.c_[r["x"], r["y"]], json.loads(r["tags"])


class Face:
    """Which way a thing looks: a lamp over the road, a bench and a mailbox towards the nearest way."""

    def __init__(self, ways):
        import shapely

        self.half = 4.2
        self.lines = [shapely.linestrings(w) for w in ways]
        self.tree = shapely.STRtree(self.lines)

    def of(self, x, y, reach=40):
        import shapely

        p = shapely.Point(x, y)
        k = self.tree.query_nearest(p, max_distance=reach, all_matches=False)
        if not len(k):
            return None
        q = shapely.line_interpolate_point(self.lines[k[0]], shapely.line_locate_point(self.lines[k[0]], p))
        d = math.hypot(q.x - x, q.y - y)
        return (math.atan2(q.y - y, q.x - x), d) if d > 0.05 else (0.0, d)


def signed(road, x, y, reach=42, aside=0.9):
    """The map puts a stop sign on the middle of its street. It really stands at the kerb on the driver's right and looks at him; he drives towards the nearer end of that street that touches another one."""
    import shapely

    p = shapely.Point(x, y)
    own = [int(k) for k in road.tree.query(p.buffer(1.5)) if road.lines[k].distance(p) < 1.5]
    if len(own) == 0:
        return []
    line = road.lines[own[0]]
    at = line.project(p)
    best = None
    for k in road.tree.query(p.buffer(reach)):
        other = road.lines[k]
        if int(k) in own and len(own) < 2:
            continue
        for g in shapely.get_parts(line.intersection(other)):
            if g.geom_type != "Point":
                continue
            d = line.project(g) - at
            if abs(d) < reach and (best is None or abs(d) < abs(best)):
                best = d
    if best is None:
        return []
    q = line.interpolate(at + math.copysign(min(3, max(1, abs(best))), best))
    b = line.interpolate(at - math.copysign(1, best))
    ux, uy = q.x - b.x, q.y - b.y
    n = math.hypot(ux, uy)
    if n < 0.1:
        return []
    ux, uy = ux / n, uy / n
    out = road.half + aside
    return [row(x + uy * out, y - ux * out, "stop_sign", math.atan2(-uy, -ux), seed(x, y))]


def row(x, y, name, turn=0.0, a=0, b=0):
    return x, y, CODE[name], round(turn / math.tau * 256) & 255, min(255, max(0, round(a))), min(255, max(0, round(b)))


def stretch(name, x0, y0, x1, y1, high, most=15.0):
    """A fence or hedge as straight parts, each at most 15 m long: the middle, the way it runs, its length and its height."""
    long = math.hypot(x1 - x0, y1 - y0)
    n = max(1, math.ceil(long / most))
    return (
        [
            row(
                x0 + (x1 - x0) * (k + 0.5) / n,
                y0 + (y1 - y0) * (k + 0.5) / n,
                name,
                math.atan2(y1 - y0, x1 - x0),
                long / n * 16,
                high * 64,
            )
            for k in range(n)
        ]
        if long > 0.4
        else []
    )


def seed(x, y):
    return int(abs(x * 7.13 + y * 3.71) * 10) % 251


def gather(roads, paths):
    from scipy.spatial import cKDTree

    say = lambda *a: print(*a, flush=True)
    trees, hedges = listed()
    say(len(trees), "trees of the City", len(hedges), "hedges")
    more = []
    out = []
    play = []
    gear = []
    road, path = Face(roads), Face(paths)
    for what, way, P, tags in mapped():
        x, y = P.mean(0).tolist() if way else P[0].tolist()
        if what == "natural=tree":
            kind = LATIN.get(
                (tags.get("genus") or tags.get("species") or tags.get("taxon") or "").lower().split(" ")[0],
                "spruce"
                if tags.get("leaf_type") == "needleleaved"
                else "maple"
                if int(abs(x * 3.1 + y * 1.7)) % 5
                else "linden",
            )
            high, wide = grown(number(tags.get("circumference")) * 32 or 14 + int(abs(x * 5.3 + y)) % 16, kind)
            more.append((x, y, kind, number(tags.get("height")) or high, number(tags.get("diameter_crown")) or wide))
        elif what == "highway=street_lamp":
            t = road.of(x, y)
            out.append(row(x, y, "lamp_cobra" if t and t[1] < 16 else "lamp_town", t[0] if t else 0, seed(x, y)))
        elif what == "highway=stop" and not way:
            out += signed(road, x, y)
        elif what == "barrier=fence" or what in ("barrier=wall", "barrier=retaining_wall"):
            if (
                tags.get("fence_type") not in ("chain_link", "wire", "railing", "metal", "barbed_wire", "electric")
                and what == "barrier=fence"
            ):
                out += [
                    s
                    for a, b in zip(P[:-1].tolist(), P[1:].tolist())
                    for s in stretch("fence", *a, *b, min(2.2, number(tags.get("height")) or 1.7))
                ]
        elif what in ("barrier=hedge", "natural=tree_row") and way:
            if what == "barrier=hedge":
                out += [
                    s
                    for a, b in zip(P[:-1].tolist(), P[1:].tolist())
                    for s in stretch("hedge", *a, *b, min(3.0, number(tags.get("height")) or 1.5))
                ]
        elif what == "leisure=playground":
            play.append((x, y, P if way else None))
        elif MAPPED.get(what):
            t = path.of(x, y, 18) or road.of(x, y, 30)
            (gear if what.startswith("playground") else out).append(
                row(x, y, MAPPED[what], t[0] if t else seed(x, y), seed(x, y))
            )
            if what.startswith("playground"):
                out.append(gear[-1])
    G = cKDTree(np.array([g[:2] for g in gear]) if gear else np.array([[1e9, 1e9]]))
    empty = 0
    for x, y, P in play:
        """A playground nobody has mapped piece by piece gets the usual set, turned to its longest side."""
        if len(G.query_ball_point((x, y), 22)):
            continue
        turn = (
            0.0
            if P is None or len(P) < 2
            else (lambda e: math.atan2(e[1], e[0]))((P[1:] - P[:-1])[np.argmax(np.hypot(*(P[1:] - P[:-1]).T))])
        )
        reach = 6.0 if P is None else float(np.median(np.hypot(*(P - [x, y]).T)))
        k = min(1.2, max(0.55, reach / 11))
        c, s = math.cos(turn), math.sin(turn)
        empty += 1
        out += [
            row(
                x + (c * u - s * v) * k,
                y + (s * u + c * v) * k,
                n,
                turn + (math.atan2(-v, -u) if n == "bench" else 0),
                seed(x + u, y),
            )
            for n, u, v in PLAY
            if k > 0.6 or n in ("climber", "swing", "bench")
        ]
    T = np.array([t[:2] for t in trees])
    far = cKDTree(T).query(np.array([m[:2] for m in more]))[0] if more else []
    fresh = [m for m, d in zip(more, far) if d > 3.2]
    say(len(more), "mapped trees,", len(fresh), "of them new;", len(play), "playgrounds,", empty, "without mapped gear")
    trees += fresh
    out += [row(x, y, kind, 0, high * 8, wide * 8) for x, y, kind, high, wide in trees] + [
        s for h in hedges for s in stretch("hedge", *h, 1.6)
    ]
    return out


def crowns_of(index):
    """How high trees stand in every 8 m of a square, in tenths of a metre: from the piece itself far out, from the city's map of trees within 12 km."""
    from PIL import Image

    half, name = json.loads((OUT / "index-6.json").read_text())["canopy"]
    C = np.array(Image.open(OUT / f"{name}.webp"))[..., 0]
    n = SIDE // 8
    step = 2 * half / len(C)
    J, I = np.nonzero(C > 85)
    X, Y = (I + 0.5) * step - half, (J + 0.5) * step - half
    H = 45 + (C[J, I].astype(float) - 110) / 135 * 140

    def of(entry):
        a, b = entry[:2]
        if entry[8]:
            return np.round(
                np.frombuffer(gzip.decompress((OUT / f"near_{a}_{b}.bin").read_bytes()), "u1")[-entry[8] :].reshape(
                    n, n
                )
                / 1.15
            )
        k = (X >= a * SIDE) & (X < (a + 1) * SIDE) & (Y >= b * SIDE) & (Y < (b + 1) * SIDE)
        out = np.zeros((n, n))
        out[((Y[k] - b * SIDE) // 8).astype(int), ((X[k] - a * SIDE) // 8).astype(int)] = H[k]
        return out

    return of


def beside(crowns, u, v, reach=5.5):
    """The same without the places where a listed tree already stands."""
    from scipy.spatial import cKDTree

    j, i = np.nonzero(crowns)
    out = crowns.copy()
    if len(u) and len(i):
        taken = cKDTree(np.c_[u, v]).query(np.c_[i * 8 + 4, j * 8 + 4])[0] < reach
        out[j[taken], i[taken]] = 0
    return np.clip(out, 0, 255).astype("u1")


def write(rows, index):
    of = crowns_of(index)
    near = {(e[0], e[1]): e for e in index["near"]}
    R = np.array(rows, float)
    a, b = np.floor(R[:, 0] / SIDE).astype(int), np.floor(R[:, 1] / SIDE).astype(int)
    total = 0
    lines = []
    n = SIDE // CELL
    for A, B in sorted({(e[0], e[1]) for e in index["near"]}):
        r = R[(a == A) & (b == B)]
        green = of(near[A, B])
        listed = r[:, 2] < len(TREES)
        if not len(r) and not green.any():
            continue
        u, v = r[:, 0] - A * SIDE, r[:, 1] - B * SIDE
        cell = (v // CELL).astype(int) * n + (u // CELL).astype(int)
        o = np.argsort(cell, kind="stable")
        r, u, v, cell = r[o], u[o], v[o], cell[o]
        raw = (
            np.bincount(cell, minlength=n * n).astype("<u2").tobytes()
            + np.c_[np.minimum(np.round(u * FINE), SIDE * FINE - 1), np.minimum(np.round(v * FINE), SIDE * FINE - 1)]
            .astype("<u2")
            .tobytes()
            + r[:, 2:6].astype("u1").tobytes()
            + beside(green, u[listed[o]], v[listed[o]]).tobytes()
        )
        f = OUT / f"yard_{A}_{B}-{EDITION}.bin"
        f.write_bytes(gzip.compress(raw, 9, mtime=0))
        total += f.stat().st_size
        lines.append([A, B, len(r)])
    (OUT / f"yards-{EDITION}.json").write_text(
        json.dumps({"names": NAMES, "trees": len(TREES), "pieces": lines}, separators=(",", ":"))
    )
    print(len(lines), "pieces", sum(l[2] for l in lines), "things", round(total / 1e6, 2), "MB", flush=True)
    return lines


def main():
    import pyarrow.parquet as pq

    from squares import flat

    t = time.time()
    roads, paths = [], []
    for r in pq.read_table(KEEP / "way.parquet", columns=["lon", "lat", "tags"]).to_pylist():
        k = dict(r["tags"])
        h = k.get("highway")
        if h is None or len(r["lon"]) < 2:
            continue
        P = flat()(np.array(r["lon"]), np.array(r["lat"]))
        if h in ("footway", "path", "cycleway", "pedestrian", "steps"):
            paths.append(P)
        elif h != "service":
            roads.append(P)
    print(len(roads), "roads", len(paths), "paths", round(time.time() - t, 1), "s", flush=True)
    rows = gather(roads, paths)
    write(rows, json.loads((OUT / "pieces.json").read_text()))
    print(round(time.time() - t), "s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
