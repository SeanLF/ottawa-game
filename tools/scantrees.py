"""Trees of Parliament Hill where the 2020 laser scan has them (tools/scanfetch.py). It reads the finished blocks and writes changed copies, never the originals.
python -I scantrees.py <hill.npz> <grow folder> <originals folder> <new out folder> <src folder>"""

import base64
import csv
import json
import pathlib
import sys

import cv2
import numpy as np
import shapely
from scipy import ndimage as nd
from scipy.optimize import linear_sum_assignment
from scipy.spatial import cKDTree
from skimage.feature import peak_local_max
from skimage.segmentation import watershed

sys.path.append(str(pathlib.Path(__file__).parent))
import hill as lawns

X0, Y0, X1, Y1, C = -520.0, 230.0, 60.0, 690.0, 0.5
CELL, MID = 128, (445492.77988908, 5029917.85523479)
HILL = [
    (-332, 230),
    (-231, 274),
    (26, 428),
    (60, 453),
    (60, 469),
    (-146, 660),
    (-160, 668),
    (-297, 656),
    (-359, 623),
    (-418, 572),
    (-434, 502),
    (-442, 421),
    (-458, 381),
    (-480, 362),
    (-453, 343),
    (-407, 332),
    (-385, 300),
    (-348, 233),
]
PLATEAU, MOST, SNAP, NEAR = 80.0, 450, 3.0, 3.5
KINDS = ("maple", "oak", "linden", "locust", "elm", "birch", "spruce", "willow", "bloom")
MIX = {"maple": 40, "linden": 20, "locust": 15, "elm": 10, "oak": 10, "birch": 5}


def crowns(chm, cell=C, least=3.0):
    """Treetops of a canopy height model, each with its own share of the canopy: x and y in cells, height and width in metres."""
    soft = nd.gaussian_filter(np.where(chm > 2.5, chm, 0), 1.0)
    peaks = peak_local_max(soft, min_distance=6, threshold_abs=least, exclude_border=False)
    marks = np.zeros(chm.shape, int)
    for k, (r, c) in enumerate(peaks, 1):
        marks[r, c] = k
    parts = watershed(-soft, marks, mask=chm > 2.5)
    out = []
    for k, part in enumerate(nd.find_objects(parts, len(peaks)), 1):
        if part is None:
            continue
        mine = parts[part] == k
        area = mine.sum() * cell * cell
        if area < 5:
            continue
        high = float(chm[part][mine].max())
        wide = float(np.clip(2 * np.sqrt(area / np.pi), 2.0, min(13.0, max(2.0, 1.1 * high))))
        out.append((float(peaks[k - 1][1]), float(peaks[k - 1][0]), high, wide))
    return np.array(out).reshape(-1, 4)


def snapped(trees, tops, reach=SNAP):
    """Which listed tree is which crown: pairs, each used once, none farther apart than reach."""
    if not len(trees) or not len(tops):
        return []
    d = np.hypot(*(trees[:, None] - tops[None]).transpose(2, 0, 1))
    a, b = linear_sum_assignment(np.where(d <= reach, d, 1e6))
    return [(int(i), int(j)) for i, j in zip(a, b) if d[i, j] <= reach]


def chosen(tops, wide, first, taken, most=MOST, near=NEAR):
    """Crowns that get a new tree: none where one stands already, the wooded slope first, then the widest."""
    have = [tuple(p) for p in taken]
    out = []
    for k in np.lexsort((-wide, ~first)):
        if len(out) >= most:
            break
        p = tops[k]
        if have and np.hypot(*(np.array(have) - p).T).min() < max(near, wide[k] * 0.4):
            continue
        have.append(tuple(p))
        out.append(int(k))
    return out


def goes(spot, ground, canopy_far, built_far, works):
    """A tree goes only where the scan shows bare ground, nothing grows within 3 m and the works cannot be the reason."""
    return bool(ground and canopy_far > 3.0 and built_far > 3.0 and not works)


def mixed(x, y):
    """A likely kind for the slope where the City lists none; the same place always gets the same one."""
    at = int(abs(x * 7.31 + y * 3.17) * 97) % sum(MIX.values())
    for name, share in MIX.items():
        at -= share
        if at < 0:
            return name


def floats(s):
    return np.frombuffer(base64.b64decode(s or ""), "<f4")


def packed(a):
    return base64.b64encode(np.asarray(a, "<f4").tobytes()).decode()


class Blocks:
    """The finished 128 m blocks of the city, as the page gets them."""

    def __init__(self, grow, originals=None):
        self.home = grow / "cache"
        self.first = originals / "cache" if originals else self.home
        self.prefix = json.loads((self.home / "city/tiles.json").read_text())["prefix"]
        self.got = {}

    def path(self, i, j):
        name = f"{self.prefix}_{i}_{j}.json"
        return self.first / name if (self.first / name).exists() else self.home / name

    def __call__(self, i, j):
        if (i, j) not in self.got:
            f = self.path(i, j)
            b = None
            if f.exists():
                d = json.loads(f.read_text())
                n = d["n"]
                png = lambda s: cv2.imdecode(
                    np.frombuffer(base64.b64decode(s.split(",")[-1]), np.uint8), cv2.IMREAD_COLOR
                ).astype("f4")
                mask, drive, pave = png(d["mask"]), png(d["drive"]), png(d["pave"])
                off = {
                    "road": (drive[..., 2] - 128) / 16,
                    "way": (mask[..., 2] - 128) / 16,
                    "wet": (mask[..., 0] - 128) / 16,
                    "pave": (pave[..., 0] - 128) / 64,
                }
                solid = np.unpackbits(np.frombuffer(base64.b64decode(d["solid"]), np.uint8))[: CELL * CELL].reshape(
                    CELL, CELL
                )
                b = {
                    "d": d,
                    "ground": floats(d["ground"]).reshape(n, n),
                    "off": off,
                    "solid": solid,
                    "trees": floats(d["trees"]).reshape(-1, 6).copy(),
                    "sort": floats(d["sort"]).copy(),
                }
            self.got[i, j] = b
        return self.got[i, j]

    def at(self, x, y):
        i, j = int(x // CELL), int(y // CELL)
        return self(i, j), x - i * CELL, y - j * CELL

    def height(self, x, y):
        b, u, v = self.at(x, y)
        g = b["ground"]
        u, v = min(u / 2, len(g) - 1.001), min(v / 2, len(g) - 1.001)
        a, c = int(u), int(v)
        s, t = u - a, v - c
        return float(
            (g[c, a] * (1 - s) + g[c, a + 1] * s) * (1 - t) + (g[c + 1, a] * (1 - s) + g[c + 1, a + 1] * s) * t
        )

    def legal(self, x, y):
        """Not in water, on a road, path or pavement, nor in or against a building."""
        b, u, v = self.at(x, y)
        if b is None:
            return False
        k, l = min(int(u * 2), CELL * 2 - 1), min(int(v * 2), CELL * 2 - 1)
        if any(m[l, k] > -0.4 for m in b["off"].values()):
            return False
        for du, dv in ((0, 0), (1.5, 0), (-1.5, 0), (0, 1.5), (0, -1.5)):
            c, cu, cv = self.at(x + du, y + dv)
            if c is not None and c["solid"][int(cv), int(cu)]:
                return False
        return True


def grids(scan):
    """Ground, canopy height and built height of the scan on a half-metre grid; row 0 is the south."""
    d = np.load(scan, allow_pickle=False)
    x, y, z, c = (d[k] for k in "xyzc")
    W, H = int((X1 - X0) / C), int((Y1 - Y0) / C)
    k = np.clip(((y - Y0) / C).astype(int), 0, H - 1) * W + np.clip(((x - X0) / C).astype(int), 0, W - 1)

    def top(m):
        g = np.full(W * H, -np.inf)
        np.maximum.at(g, k[m], z[m])
        g[np.isinf(g)] = np.nan
        return g.reshape(H, W)

    n = np.bincount(k[c == 2], minlength=W * H)
    s = np.bincount(k[c == 2], z[c == 2], W * H)
    with np.errstate(invalid="ignore"):
        ground = (s / n).reshape(H, W)
    seen = np.isfinite(ground)
    ground = ground[tuple(nd.distance_transform_edt(~seen, return_distances=False, return_indices=True))]
    return ground, np.nan_to_num(top(c == 5) - ground), np.nan_to_num(top(c == 1) - ground), seen


def cell(x, y):
    return int((y - Y0) / C), int((x - X0) / C)


def report_tops(chm, built):
    """The same treetop rule as the first comparison, so that before and after can be set beside it."""
    soft = nd.gaussian_filter(np.where(chm > 2.5, chm, 0), 1.5)
    at = np.argwhere((soft == nd.maximum_filter(soft, size=11)) & (soft > 3) & ~built)
    return np.c_[X0 + (at[:, 1] + 0.5) * C, Y0 + (at[:, 0] + 0.5) * C]


def city(grow, kind_of):
    """The City's own trees: where they stand and which kind."""
    rows = [r for r in csv.reader((grow / "cache/region/trees.csv").open()) if not r[3].startswith("Hedge")]
    at = np.array([(float(r[1]) - MID[0], float(r[2]) - MID[1]) for r in rows])
    return cKDTree(at), [KINDS.index(kind_of(r[3])[0]) for r in rows]


def main(scan, grow, originals, out, src):
    grow, originals, out, src = (pathlib.Path(p) for p in (grow, originals, out, src))
    sys.dont_write_bytecode = True
    sys.path.append(str(grow))
    from kerbside import species

    blocks = Blocks(grow, originals)
    ground, chm, other, seen = grids(scan)
    H, W = chm.shape
    hill = shapely.Polygon(HILL)
    shapely.prepare(hill)
    inside = lambda p: shapely.contains_xy(hill, p[:, 0], p[:, 1])
    here, note = lawns.lay(blocks, grow, src)
    every = here.keys
    works = shapely.Polygon(lawns.game(lawns.PLAN["works"]))
    shapely.prepare(works)
    dug = lambda p: shapely.contains_xy(works, p[:, 0], p[:, 1])
    X, Y = np.meshgrid(X0 + (np.arange(W) + 0.5) * C, Y0 + (np.arange(H) + 0.5) * C)
    keys = sorted(
        {(int(x // CELL), int(y // CELL)) for x, y in HILL}
        | {
            (int(x // CELL), int(y // CELL))
            for x, y in zip(X[::40, ::40].ravel(), Y[::40, ::40].ravel())
            if shapely.contains_xy(hill, x, y)
        }
    )
    keys = [k for k in keys if blocks(*k)]
    solid = np.zeros((H, W), bool)
    for i, j in keys:
        for v, u in zip(*np.nonzero(blocks(i, j)["solid"])):
            r, c = int((j * CELL + v - Y0) / C), int((i * CELL + u - X0) / C)
            if 0 <= r < H - 1 and 0 <= c < W - 1:
                solid[r : r + 2, c : c + 2] = True
    veg = np.where(nd.binary_dilation(solid, iterations=2), 0, chm)
    got = crowns(veg)
    tops = np.c_[X0 + (got[:, 0] + 0.5) * C, Y0 + (got[:, 1] + 0.5) * C]
    k = inside(tops)
    tops, high, wide = tops[k], got[k, 2], got[k, 3]
    real = [(key, n) for key in keys for n, t in enumerate(blocks(*key)["trees"]) if t[5] < 0.5]
    at = np.array([blocks(*key)["trees"][n, :2] for key, n in real]).reshape(-1, 2)
    mine = inside(at)
    real = [r for r, m in zip(real, mine) if m]
    at = at[mine]
    canopy_far = nd.distance_transform_edt(~(veg > 1.5)) * C
    built_far = nd.distance_transform_edt(~((other > 1.0) & (chm < 1.5) | solid)) * C
    bare = lambda x, y: bool(seen[cell(x, y)])
    built = nd.binary_dilation(solid, iterations=4)
    peaks = report_tops(np.where(solid, 0, chm), built)
    peaks = peaks[inside(peaks)]

    def measure():
        T = np.array([t[:2] for key in keys for t in blocks(*key)["trees"] if t[5] < 0.5])
        tree = cKDTree(T)
        here = T[inside(T)]
        lost = np.array([canopy_far[cell(*p)] > 3 for p in here])
        miss = tree.query(peaks)[0] > 5
        slope = np.array([ground[cell(*p)] < PLATEAU for p in peaks])
        return {
            "tops": len(peaks),
            "tops_without_tree_5m": int(miss.sum()),
            "slope_tops": int(slope.sum()),
            "slope_tops_without_tree_5m": int((miss & slope).sum()),
            "trees": len(here),
            "trees_without_canopy_3m": int(lost.sum()),
        }

    before = measure()
    gone = [
        r
        for r, p in zip(real, at)
        if goes(p, bare(*p), canopy_far[cell(*p)], built_far[cell(*p)], works=ground[cell(*p)] >= PLATEAU)
    ]
    k = ~dug(tops)
    tops, high, wide = tops[k], high[k], wide[k]
    pairs = snapped(at, tops)
    used = set()
    moved = 0
    for i, j in pairs:
        key, n = real[i]
        t = blocks(*key)["trees"][n]
        x, y = tops[j]
        if blocks.legal(x, y) and here.clear(x, y) and (int(x // CELL), int(y // CELL)) == key:
            t[0], t[1], t[2] = x, y, blocks.height(x, y)
            moved += 1
        t[3], t[4] = high[j], wide[j]
        used.add(j)
    standing = [
        blocks(*key)["trees"][n, :2]
        for key in keys
        for n, t in enumerate(blocks(*key)["trees"])
        if t[5] < 0.5 and (key, n) not in gone
    ]
    free = np.array(
        [k for k in range(len(tops)) if k not in used and blocks.legal(*tops[k]) and here.clear(*tops[k])], int
    )
    first = np.array([ground[cell(*tops[k])] < PLATEAU for k in free], bool)
    hand = [(*lawns.game([[px, py]])[0], h, w) for px, py, h, w in lawns.PLAN["trees"]]
    hand = [t for t in hand if blocks.legal(t[0], t[1]) and here.clear(t[0], t[1])]
    room = MOST - len(hand) - int(inside(np.array(standing).reshape(-1, 2)).sum())
    new = [int(free[k]) for k in chosen(tops[free], wide[free], first, standing, most=max(0, room))]
    listed, kinds = city(grow, species)
    added = {k: 0 for k in keys}
    woken = set()
    fresh = {k: [] for k in keys}
    source = {"city list": 0, "mix": 0}

    def kind(x, y):
        d, n = listed.query((x, y))
        source["city list" if d <= 3 else "mix"] += 1
        return kinds[n] if d <= 3 else KINDS.index(mixed(x, y))

    for x, y, tall, broad in [(*tops[k], high[k], wide[k]) for k in new] + hand:
        key = (int(x // CELL), int(y // CELL))
        b = blocks(*key)
        added.setdefault(key, 0)
        added[key] += 1
        fresh.setdefault(key, [])
        row = [x, y, blocks.height(x, y), tall, broad, 0]
        T = b["trees"]
        dream = [
            n for n in np.flatnonzero(T[:, 5] >= 0.5) if np.hypot(*(T[n, :2] - (x, y))) < 3 and (key, n) not in woken
        ]
        if dream:
            n = min(dream, key=lambda n: np.hypot(*(T[n, :2] - (x, y))))
            T[n] = row
            woken.add((key, n))
            b["sort"][n] = kind(x, y) + 1
        else:
            fresh[key].append((row, kind(x, y) + 1))
    for key in every:
        b = blocks(*key)
        for t in b["trees"]:
            if (int(t[0] // CELL), int(t[1] // CELL)) != key:
                continue
            high_now = blocks.height(t[0], t[1])
            now = b["ground"]
            b["ground"] = b["was"]
            high_then = blocks.height(t[0], t[1])
            b["ground"] = now
            if abs(high_now - high_then) > 0.01:
                t[2] += high_now - high_then
    crowded = [
        (key, n)
        for key in keys
        for n, t in enumerate(blocks(*key)["trees"])
        if t[5] < 0.5 and inside(t[None, :2])[0] and not here.clear(t[0], t[1])
    ]
    gone = list(set(gone) | set(crowded))
    for key in keys:
        b = blocks(*key)
        keep = np.array([(key, n) not in gone for n in range(len(b["trees"]))], bool)
        T, S = b["trees"][keep], b["sort"][keep]
        if fresh[key]:
            T = np.vstack([T, np.array([r for r, _ in fresh[key]], "f4")])
            S = np.r_[S, [s for _, s in fresh[key]]]
        b["trees"], b["sort"] = T.astype("f4"), S.astype("f4")
    after = measure()
    (out / "blocks").mkdir(parents=True, exist_ok=True)
    report = {}
    for key in every:
        b = blocks(*key)
        d = {**b["new"], "trees": packed(b["trees"]), "sort": packed(b["sort"])}
        if all(d[k] == b["d"][k] for k in d):
            continue
        name = blocks.path(*key).name
        text = json.dumps(d).encode()
        (out / "blocks" / name).write_bytes(text)
        was = blocks.path(*key).read_bytes()
        zipped = lambda s: len(__import__("gzip").compress(s, 5, mtime=0))
        report[name] = {
            "added": added.get(key, 0),
            "gone": sum(g[0] == key for g in gone),
            "gzip_before": zipped(was),
            "gzip_after": zipped(text),
        }
    summary = {
        "before": before,
        "after": after,
        "ground": note,
        "added": len(new),
        "by_hand": len(hand),
        "trees_on_the_hill": int(
            inside(np.array([t[:2] for k in keys for t in blocks(*k)["trees"] if t[5] < 0.5])).sum()
        ),
        "of_them_woken_from_solarpunk": len(woken),
        "snapped": len(pairs),
        "moved": moved,
        "gone": len(gone),
        "species": source,
        "blocks": report,
    }
    (out / "report.json").write_text(json.dumps(summary, indent=1))
    print(json.dumps(summary, indent=1))
    far(blocks, keys, grow, originals, out)


LEVELS = (0, 60, 110, 155, 200, 245)


def canopy_patch(codes, was, now, first):
    """The far woods, one code per 12 m: only cells whose trees changed, and never lower than before."""
    n = codes.shape[0]
    step = 12.0

    def discs(trees):
        high = np.zeros((n * 3, n * 3), "f4")
        for x, y, h, wide in sorted(trees, key=lambda t: t[2]):
            cv2.circle(
                high,
                (int(((x + first) / (step / 3) - 0.5) * 16), int(((y + first) / (step / 3) - 0.5) * 16)),
                max(8, int(wide * 0.5 / (step / 3) * 16)),
                float(h),
                -1,
                cv2.LINE_8,
                4,
            )
        return high.reshape(n, 3, n, 3).transpose(0, 2, 1, 3).reshape(n, n, 9)

    a, b = discs(was), discs(now)
    count = (b > 0).sum(-1)
    high = b.sum(-1) / np.maximum(count, 1)
    made = np.array(LEVELS, "u1")[np.digitize(high, (7, 11.5, 17)) + 2]
    change = (a != b).any(-1) & (count > 1) & (codes > 0) & (made > codes)
    return np.where(change, made, codes).astype("u1"), int(change.sum())


def far(blocks, keys, grow, originals, out):
    from PIL import Image

    home = grow / "page/models/far"
    half, name = json.loads((home / "index-6.json").read_text())["canopy"]
    first = originals / "far" / f"{name}.webp"
    codes = np.array(Image.open(first if first.exists() else home / f"{name}.webp"))[..., 0]
    read = lambda T: [(t[0], t[1], t[3], t[4]) for t in T if t[5] < 0.5]
    was = [r for k in keys for r in read(floats(blocks(*k)["d"]["trees"]).reshape(-1, 6))]
    now = [r for k in keys for r in read(blocks(*k)["trees"])]
    made, cells = canopy_patch(codes, was, now, half)
    (out / "far").mkdir(exist_ok=True)
    Image.fromarray(np.dstack([made] * 3)).save(out / "far" / f"{name}.webp", lossless=True, quality=100, method=6)
    print("far canopy cells changed", cells)


if __name__ == "__main__":
    main(*sys.argv[1:6])
