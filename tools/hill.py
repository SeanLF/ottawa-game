import base64
import json
import pathlib
import re

import cv2
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from skimage.restoration import inpaint_biharmonic

HOME = pathlib.Path(__file__).parent
PLAN = json.loads((HOME / "hill.json").read_text())
X0, Y0, X1, Y1, CELL = -512.0, 128.0, 128.0, 768.0, 128
PAVED, FEET, LAID, BLEND = 3.5, 3.5, 12.5, 6.0
TRUNK, LANE, THING = 1.25, 2.75, 3.25


def game(points):
    p = PLAN["photo"]
    return np.array(points, float) / [p["per_metre"], -p["per_metre"]] + [p["x"], p["y"]]


def image(text):
    return cv2.imdecode(np.frombuffer(base64.b64decode(text.split(",")[-1]), np.uint8), cv2.IMREAD_COLOR)


def painted(d):
    """Where a block has drive, pavement or path, on its half-metre pictures; row 0 is the south."""
    return (image(d["drive"])[..., 2] > 128) | (image(d["pave"])[..., 0] > 128) | (image(d["mask"])[..., 2] > 128)


def things(d):
    return np.frombuffer(base64.b64decode(d.get("things") or ""), "<f4").reshape(-1, 7)


def laid(src):
    """The outlines the game lays over the city today: paving-areas.json and the Welcome Centre's own walls."""
    rows = [
        r
        for r in json.loads((src / "place/ground/city-blocks/paving-areas.json").read_text())
        if "today" in r["styles"]
    ]
    out = [np.array([p[:2] for p in r["polygon"]], float) for r in rows]
    text = (src / "place/buildings/landmarks/welcome.ts").read_text()
    walls = [json.loads(re.search(rf"const {side}=(\[\[.*?\]\]);", text).group(1)) for side in ("WEST", "EAST")]
    return out + [np.array([p[:2] for side in walls for p in side], float)]


def outlines(shapes, step):
    m = np.zeros((int((Y1 - Y0) / step), int((X1 - X0) / step)), np.uint8)
    for s in shapes:
        cv2.fillPoly(m, [np.round(((s - [X0, Y0]) / step - 0.5) * 16).astype(np.int32)], 1, shift=4)
    return m > 0


def keys(blocks):
    return [
        (i, j)
        for i in range(int(X0 // CELL), int(X1 // CELL))
        for j in range(int(Y0 // CELL), int(Y1 // CELL))
        if blocks(i, j)
    ]


def smoothed(ground, paved, built, outline, works):
    """Heights on the 2 m grid, smoothed on works ground only; paved and built are on the half-metre grid."""
    far = lambda m: nd.distance_transform_edt(~m) * 0.5 if m.any() else np.full(m.shape, 1e9)
    node = lambda m: np.pad(m[::4, ::4], ((0, 1), (0, 1)), mode="edge")
    held = ~works | ~np.isfinite(ground) | nd.binary_dilation(ground < 79.5, iterations=3)
    for m, reach in ((paved, PAVED), (built, FEET), (outline, LAID)):
        held |= node(far(m)) <= reach
    share = np.clip(nd.distance_transform_edt(~held) * 2 / BLEND, 0, 1)
    fill = inpaint_biharmonic(np.nan_to_num(ground, nan=80.0).astype(float), share > 0)
    return np.where(share > 0, ground + share * (fill - ground), ground).astype("f4")


class Ground:
    """What the original layout holds in place: paint, lanes, things and laid outlines."""

    def __init__(self, blocks, grow, src):
        self.keys = keys(blocks)
        self.paved = np.zeros((int((Y1 - Y0) * 2), int((X1 - X0) * 2)), bool)
        self.built = np.zeros_like(self.paved)
        stuff = []
        for i, j in self.keys:
            b = blocks(i, j)
            u, v = int((i * CELL - X0) * 2), int((j * CELL - Y0) * 2)
            cut = np.s_[v : v + 256, u : u + 256]
            self.paved[cut] = painted(b["d"])
            self.built[cut] = b["solid"].repeat(2, 0).repeat(2, 1) > 0
            stuff += things(b["d"])[:, :2].tolist()
        rows = json.loads((src / "place/street/props/prop-rows.json").read_text())
        stuff += [[r["x"], r["y"]] for r in rows if r["world"] in ("today", "both")]
        self.stuff = cKDTree(np.array(stuff))
        self.outline = outlines(laid(src), 0.5)
        road = json.loads((grow / "cache/city/drives.json").read_text())["ways"]
        lanes = []
        for w in road:
            p = np.array(w[9:], float).reshape(-1, 2)
            for a, b in zip(p, p[1:]):
                if (np.minimum(a, b) < [X1, Y1]).all() and (np.maximum(a, b) > [X0, Y0]).all():
                    lanes += list(a + (b - a) * np.linspace(0, 1, int(np.hypot(*(b - a)) * 4) + 2)[:, None])
        self.lanes = cKDTree(np.array(lanes))
        self.to_paint = nd.distance_transform_edt(~self.paved) * 0.5
        self.to_laid = nd.distance_transform_edt(~self.outline) * 0.5

    def clear(self, x, y):
        """Whether a trunk may stand here."""
        r, c = int((y - Y0) * 2), int((x - X0) * 2)
        return bool(
            self.to_paint[r, c] > TRUNK
            and self.to_laid[r, c] > THING
            and self.lanes.query((x, y))[0] > LANE
            and self.stuff.query((x, y))[0] > THING
        )


def lay(blocks, grow, src):
    here = Ground(blocks, grow, src)
    nx, ny = int((X1 - X0) / 2) + 1, int((Y1 - Y0) / 2) + 1
    ground = np.full((ny, nx), np.nan, "f4")
    corner = lambda i, j: (int((j * CELL - Y0) / 2), int((i * CELL - X0) / 2))
    for i, j in here.keys:
        r, c = corner(i, j)
        ground[r : r + 65, c : c + 65] = blocks(i, j)["ground"]
    works = outlines([game(PLAN["works"])], 2.0)
    works = np.pad(works, ((0, 1), (0, 1))) & np.isfinite(ground)
    made = smoothed(ground, here.paved, here.built, here.outline, works)
    for i, j in here.keys:
        b = blocks(i, j)
        d = dict(b["d"])
        r, c = corner(i, j)
        was = b["ground"]
        now = made[r : r + 65, c : c + 65].copy()
        b["was"] = was
        if not np.array_equal(was, now, equal_nan=True):
            d["ground"] = base64.b64encode(now.astype("<f4").tobytes()).decode()
            b["ground"] = now
            t = things(d).copy()
            if len(t):
                u, v = np.clip((t[:, 0] - i * CELL) / 2, 0, 63.999), np.clip((t[:, 1] - j * CELL) / 2, 0, 63.999)
                a, k = u.astype(int), v.astype(int)
                s, q = u - a, v - k
                on = lambda g: (
                    (g[k, a] * (1 - s) + g[k, a + 1] * s) * (1 - q) + (g[k + 1, a] * (1 - s) + g[k + 1, a + 1] * s) * q
                )
                shift = on(now) - on(was)
                moved = np.abs(shift) > 0.01
                if moved.any():
                    t[moved, 2] += shift[moved].astype("f4")
                    d["things"] = base64.b64encode(t.astype("<f4").tobytes()).decode()
        b["new"] = d
    change = np.nan_to_num(made - ground)
    note = {
        "ground_nodes_changed": int((np.abs(change) > 0.02).sum()),
        "most_raised": float(change.max()),
        "most_lowered": float(change.min()),
    }
    return here, note
