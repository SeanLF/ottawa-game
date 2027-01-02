import base64
import json
import math
import os
import pathlib
import re
import sys

import cv2
import numpy as np
import shapely

from land import local

HERE = pathlib.Path(__file__).resolve().parent
CELL = 128
CACHE = pathlib.Path(os.environ.get("CACHE", HERE / "cache"))
TILE = re.search(r"cache/(s?t\d+)_", (HERE / "tile.py").read_text())[1]
KIND = {
    "Refrigerated Ice Surface": ("court",),
    "Oval": ("oval",),
    "Rink": ("board",),
    "Puddle": ("puddle",),
    "Double Surface": ("board", "board"),
    "Rink with Puddle": ("board", "puddle"),
    "Rink with Puddle and Oval": ("board", "puddle"),
}
SIZE = {
    "board": [(40, 18), (34, 16), (28, 14), (22, 12)],
    "puddle": [(20, 14), (15, 10), (11, 8)],
    "court": [(40, 18), (28, 14)],
    "oval": [(90, 34), (60, 24)],
}
ROUND = {"board": 5, "puddle": 5, "court": 6, "oval": 11}
blocks = {}


def block(i, j):
    if (i, j) not in blocks:
        p = CACHE / f"{TILE}_{i}_{j}.json"
        if not p.exists():
            blocks[i, j] = None
            return None
        d = json.loads(p.read_text())
        f = lambda k, n: (
            np.frombuffer(base64.b64decode(d[k]), "<f4").reshape(-1, n) if d.get(k) else np.zeros((0, n), "f4")
        )
        pic = lambda k: cv2.imdecode(np.frombuffer(base64.b64decode(d[k].split(",", 1)[-1]), "u1"), cv2.IMREAD_COLOR)[
            :, :, ::-1
        ]
        far = lambda v: (v.astype("f4") / 255 - 0.502) * 15.94
        m, w = pic("mask"), pic("drive")
        hard = np.maximum(np.maximum(far(m[:, :, 1]), far(m[:, :, 2])), far(cv2.resize(w, m.shape[1::-1])[:, :, 0]))
        blocks[i, j] = dict(
            ground=f("ground", 1).reshape(d["n"], d["n"]),
            hard=hard,
            trees=f("trees", 6)[:, [0, 1, 4]],
            walls=f("walls", 8)[:, :4],
        )
    return blocks[i, j]


def look(x, y, key):
    out = np.full(x.shape, np.nan)
    for i, j in {(int(a), int(b)) for a, b in zip(np.floor(x / CELL).ravel(), np.floor(y / CELL).ravel())}:
        b = block(i, j)
        on = (np.floor(x / CELL) == i) & (np.floor(y / CELL) == j)
        if b is None:
            continue
        g = b[key]
        h, w = g.shape
        u, v = x[on] - i * CELL, y[on] - j * CELL
        out[on] = cv2.remap(
            g.astype("f4"),
            (u / 2 if key == "ground" else u / CELL * w - 0.5).astype("f4")[:, None],
            (v / 2 if key == "ground" else v / CELL * h - 0.5).astype("f4")[:, None],
            cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_REPLICATE,
        )[:, 0]
    return out


def around(x, y, r):
    T, W = [], []
    for i in range(math.floor((x - r) / CELL), math.floor((x + r) / CELL) + 1):
        for j in range(math.floor((y - r) / CELL), math.floor((y + r) / CELL) + 1):
            b = block(i, j)
            if b:
                T.append(b["trees"])
                W.append(b["walls"])
    return (np.vstack(T) if T else np.zeros((0, 3))), (
        shapely.multilinestrings([shapely.linestrings(np.vstack(W).reshape(-1, 2, 2))])
        if W and sum(map(len, W))
        else None
    )


def rounded(x, y, a, l, w, r):
    t = np.radians(np.arange(0, 91, 18))
    c = [
        (l / 2 - r, w / 2 - r, 0),
        (-l / 2 + r, w / 2 - r, 90),
        (-l / 2 + r, -w / 2 + r, 180),
        (l / 2 - r, -w / 2 + r, 270),
    ]
    P = [(cx + r * np.cos(t + math.radians(d)), cy + r * np.sin(t + math.radians(d))) for cx, cy, d in c]
    u, v = np.concatenate([p[0] for p in P]), np.concatenate([p[1] for p in P])
    s, c = math.sin(a), math.cos(a)
    return np.c_[x + u * c - v * s, y + u * s + v * c]


def place(x0, y0, kind, taken, reach=70, paved=False):
    T, W = around(x0, y0, reach + 60)
    for l, w in SIZE[kind]:
        u, v = np.meshgrid(np.linspace(-l / 2 - 2, l / 2 + 2, 13), np.linspace(-w / 2 - 2, w / 2 + 2, 9))
        best = None
        for a in np.radians(np.arange(0, 180, 15)):
            s, c = math.sin(a), math.cos(a)
            U, V = u * c - v * s, u * s + v * c
            for r in np.arange(0, reach, 5):
                for q in np.arange(0, 2 * math.pi, max(0.35, 6 / max(r, 1))) if r else [0]:
                    x, y = x0 + r * math.cos(q), y0 + r * math.sin(q)
                    hard = look(x + U, y + V, "hard")
                    if not np.isfinite(hard).all() or (not paved and hard.max() > -0.6):
                        continue
                    g = look(x + U, y + V, "ground")
                    spread = float(np.ptp(g))
                    if spread > 1.1:
                        continue
                    cost = r + spread * 14
                    if best and cost >= best[0]:
                        continue
                    ring = shapely.Polygon(rounded(x, y, a, l, w, ROUND[kind]))
                    wide = ring.buffer(2.5)
                    if any(wide.intersects(t) for t in taken) or (W is not None and wide.intersects(W)):
                        continue
                    if len(T) and (shapely.contains_xy(ring.buffer(1.5), T[:, 0], T[:, 1])).any():
                        continue
                    best = (cost, ring, a, l, w, spread)
        if best:
            return best
    return None


def main(osm, city, out):
    O = json.load(open(osm))["elements"]
    C = json.load(open(city))["features"]
    known = []
    rows = []
    taken = []
    lost = []
    for e in O:
        t = e.get("tags", {})
        if (
            t.get("leisure") != "ice_rink"
            or t.get("building")
            or t.get("sport") == "curling"
            or t.get("seasonal") == "no"
            or e["type"] == "relation"
        ):
            continue
        P = (
            local([[g["lon"], g["lat"]] for g in e["geometry"]])
            if e["type"] == "way"
            else local([[e["lon"], e["lat"]]])
        )
        known.append(dict(name=t.get("name", ""), P=np.array(P), free=True))

    def add(name, ring, kind, change, light, spread, world="both"):
        P = np.array(ring.exterior.coords)[:-1]
        P = P if shapely.is_ccw(ring.exterior) else P[::-1]
        taken.append(ring.buffer(3))
        rows.append(
            dict(
                name=name,
                kind=kind,
                change=change,
                light=light,
                world=world,
                spread=round(float(spread), 2),
                ring=np.round(P, 1).tolist(),
            )
        )

    def outline(name, k, kind, change, light):
        ring = shapely.Polygon(k["P"]).buffer(0).simplify(0.15)
        x, y = np.array(ring.exterior.coords).T
        g = look(x, y, "ground")
        if np.isfinite(g).all():
            add(name, ring, kind, change, light, np.ptp(g))
            return True
        return False

    for f in C:
        a = f["attributes"]
        kinds = KIND.get(a["RINK_TYPE"], ())
        if not kinds:
            continue
        x, y = local([[f["geometry"]["x"], f["geometry"]["y"]]])[0]
        name = (a["RINK_PARK_NAME"] or "").split("(")[0].strip()
        if block(math.floor(x / CELL), math.floor(y / CELL)) is None:
            continue
        near = sorted(
            (k for k in known if k["free"] and np.hypot(*(k["P"].mean(0) - [x, y])) < 140),
            key=lambda k: np.hypot(*(k["P"].mean(0) - [x, y])),
        )
        shapes = [k for k in near if len(k["P"]) > 2]
        for k in near:
            k["free"] = False
        change = "none" if a["FACILITY"] in (None, "None") else "hut"
        light = a["LIGHTS_TYPE"] != "None"
        spot = near[0]["P"].mean(0) if near else (x, y)
        for n, kind in enumerate(kinds):
            if n < len(shapes) and outline(name, shapes[n], kind, change if n == 0 else "none", light):
                continue
            b = place(*spot, kind, taken)
            if b:
                add(name, b[1], kind, change if n == 0 else "none", light, b[5])
            else:
                lost.append((name, kind))
    for k in known:
        if not k["free"]:
            continue
        x, y = k["P"].mean(0)
        if block(math.floor(x / CELL), math.floor(y / CELL)) is None:
            continue
        hall = "Rideau Hall" in k["name"]
        if len(k["P"]) > 2:
            outline(
                k["name"].replace(" Skating Rink", "").replace(" Ice Rink", ""),
                k,
                "court" if hall else "board",
                "hut" if hall else "none",
                True,
            )
            continue
        b = place(x, y, "board", taken)
        if b:
            add(k["name"].replace(" Ice Rink", ""), b[1], "board", "none", True, b[5])
        else:
            lost.append((k["name"], "point"))
    for k in json.loads((HERE / "rinks.json").read_text()):
        x, y = local([k["at"]])[0]
        if block(math.floor(x / CELL), math.floor(y / CELL)) is None:
            lost.append((k["name"], "no block"))
            continue
        b = place(x, y, k["kind"], taken, paved=k.get("paved", False))
        if b:
            add(k["name"], b[1], k["kind"], k["change"], True, b[5], "solarpunk")
        else:
            lost.append((k["name"], "no room"))
    pathlib.Path(out).write_text(
        "[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]\n"
    )
    print(len(rows), "rinks; no room for", lost)
    for r in rows:
        if r["kind"] in ("court", "oval") or r["spread"] > 1:
            P = np.array(r["ring"])
            print(
                r["name"],
                r["kind"],
                P.mean(0).round(1),
                np.ptp(P, axis=0).round(1),
                "points",
                len(P),
                "spread",
                r["spread"],
            )


if __name__ == "__main__":
    main(*sys.argv[1:4])
