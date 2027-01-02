import json
import math
import os
import pathlib
import sys

import cv2
import numpy as np
import shapely

from land import local
from rinks import CELL, around, look

HERE = pathlib.Path(__file__).resolve().parent
PHOTO = pathlib.Path(os.environ.get("CACHE", HERE / "cache"))
S = 8
RULES = json.loads((HERE / "courts.json").read_text())
LONG, WIDE = RULES["tennis"]["size"]
PICKLE = RULES["pickleball"]["size"]


def photo(x, y, r):
    n = int(2 * r * S)
    out = np.zeros((n, n, 3), "u1")
    X0, Y1 = x - r, y + r
    for i in range(math.floor((x - r) / CELL), math.floor((x + r) / CELL) + 1):
        for j in range(math.floor((y - r) / CELL), math.floor((y + r) / CELL) + 1):
            f = PHOTO / f"a_{i}_{j}.jpg"
            if not f.exists():
                continue
            p = cv2.imread(str(f))
            p = p if p.shape[0] == CELL * S else cv2.resize(p, (CELL * S, CELL * S))
            u, v = round((i * CELL - X0) * S), round((Y1 - (j + 1) * CELL) * S)
            a, b, c, d = max(0, u), max(0, v), min(n, u + CELL * S), min(n, v + CELL * S)
            if c > a and d > b:
                out[b:d, a:c] = p[b - v : d - v, a - u : c - u]
    return out


def level(x, y, a, l, w):
    r = math.hypot(l, w) / 2 + 2
    p = photo(x, y, r)
    c = p.shape[0] / 2
    M = cv2.getRotationMatrix2D((c, c), -math.degrees(a), 1)
    M[:, 2] += [l * S / 2 - c, w * S / 2 - c]
    return cv2.warpAffine(p, M, (int(l * S), int(w * S)), flags=cv2.INTER_AREA)


def frame(ring):
    P = np.array(shapely.Polygon(ring).minimum_rotated_rectangle.exterior.coords)[:4]
    e = [P[1] - P[0], P[2] - P[1]]
    k = int(np.hypot(*e[1]) > np.hypot(*e[0]))
    a = math.atan2(e[k][1], e[k][0]) % math.pi
    return *P.mean(0), a, float(np.hypot(*e[k])), float(np.hypot(*e[1 - k]))


def turned(p, x, y, a):
    c, s = math.cos(a), math.sin(a)
    d = np.atleast_2d(p) - [x, y]
    return np.c_[d[:, 0] * c + d[:, 1] * s, d[:, 1] * c - d[:, 0] * s]


def back(q, x, y, a):
    c, s = math.cos(a), math.sin(a)
    q = np.atleast_2d(q)
    return np.c_[x + q[:, 0] * c - q[:, 1] * s, y + q[:, 0] * s + q[:, 1] * c]


def lines():
    l, w = LONG * S, WIDE * S
    m = np.zeros((int(w) + 17, int(l) + 17), "f4")
    q = lambda u, v: (round(u * S + l / 2 + 8), round(v * S + w / 2 + 8))
    h = LONG / 2
    side = 8.23 / 2
    serve = 6.4
    for a, b in [
        ((-h, -WIDE / 2), (h, -WIDE / 2)),
        ((-h, WIDE / 2), (h, WIDE / 2)),
        ((-h, -side), (h, -side)),
        ((-h, side), (h, side)),
        ((-h, -WIDE / 2), (-h, WIDE / 2)),
        ((h, -WIDE / 2), (h, WIDE / 2)),
        ((-serve, -side), (-serve, side)),
        ((serve, -side), (serve, side)),
        ((-serve, 0), (serve, 0)),
    ]:
        cv2.line(m, q(*a), q(*b), 1.0, 1)
    near = cv2.dilate(m, np.ones((9, 9))) - cv2.dilate(m, np.ones((3, 3)))
    return m / m.sum() - near / near.sum()


def hunt(ring, most, least=RULES["hunt"]["least"]):
    x, y, a, l, w = frame(ring)
    best = []
    for turn in (a, a + math.pi / 2):
        L, W = (l, w) if turn == a else (w, l)
        p = cv2.cvtColor(level(x, y, turn, L + 6, W + 6), cv2.COLOR_BGR2GRAY)
        p = cv2.createCLAHE(3.0, (8, 8)).apply(p)
        p = cv2.GaussianBlur(cv2.morphologyEx(p, cv2.MORPH_TOPHAT, np.ones((9, 9), "u1")).astype("f4"), (3, 3), 0)
        T = lines()
        if min(np.array(p.shape) - T.shape) <= 0:
            continue
        hit = cv2.matchTemplate(p, T, cv2.TM_CCORR)
        got = []
        while len(got) < most:
            v, u = np.unravel_index(hit.argmax(), hit.shape)
            s = float(hit[v, u])
            if s <= least:
                break
            got.append(
                (
                    s,
                    *back(
                        [((u + T.shape[1] / 2) / S - (L + 6) / 2, -((v + T.shape[0] / 2) / S - (W + 6) / 2))],
                        x,
                        y,
                        turn,
                    )[0],
                    turn % math.pi,
                )
            )
            hit[max(0, v - int(WIDE * S)) : v + int(WIDE * S), max(0, u - int(LONG * S)) : u + int(LONG * S)] = 0
        if sum(g[0] for g in got) > sum(b[0] for b in best):
            best = got
    return best


def tone(p, keep, paint=None):
    q = p[keep] * np.array(RULES["tone"]["gain"])[::-1]
    if len(q) < 40:
        return None
    b = q @ np.array([0.114, 0.587, 0.299])
    lo, hi = np.percentile(b, [45, 88])
    q = q[(b >= lo) & (b <= hi)]
    q = np.median(q, 0)[::-1]
    return [round(float(v)) for v in (q if paint is None else q + (np.array(paint) - q) * RULES["tone"]["share"])]


def segments(rows):
    out = []
    for key, L in rows.items():
        i, j = map(int, key.split(","))
        for l in L:
            P = np.cumsum(np.array(l[3:]).reshape(-1, 2), 0) / 100 + [i * CELL, j * CELL]
            out += [(*a, *b) for a, b in zip(P, P[1:])]
    return np.array(out)


def bounds(courts, F, hull=None):
    a = courts[0][2]
    x, y = np.mean([c[:2] for c in courts], 0)
    box = []
    for cx, cy, _, l, w, *_ in courts:
        u, v = turned([cx, cy], x, y, a)[0]
        box.append((u - l / 2, v - w / 2, u + l / 2, v + w / 2))
    B = np.array(box)
    lo = [B[:, 0].min(), B[:, 1].min()]
    hi = [B[:, 2].max(), B[:, 3].max()]
    room = RULES["room"]
    out = []
    seen = []
    near = F[np.hypot((F[:, 0] + F[:, 2]) / 2 - x, (F[:, 1] + F[:, 3]) / 2 - y) < 80]
    p, q = turned(near[:, :2], x, y, a), turned(near[:, 2:], x, y, a)
    H = turned(hull, x, y, a) if hull is not None else None
    for ax, sg in ((0, -1), (1, -1), (0, 1), (1, 1)):
        o = 1 - ax
        edge = (lo if sg < 0 else hi)[ax]
        flat = np.abs(p[:, ax] - q[:, ax]) < 0.16 * np.abs(p[:, o] - q[:, o]) + 0.05
        off = ((p[:, ax] + q[:, ax]) / 2 - edge) * sg
        share = np.minimum(np.maximum(p[:, o], q[:, o]), hi[o]) - np.maximum(np.minimum(p[:, o], q[:, o]), lo[o])
        ok = flat & (off > 0.3) & (off < (room["ends"] if ax == 0 else room["sides"])[1]) & (share > 0)
        least = (room["ends"] if ax == 0 else room["sides"])[0]
        if ok.any():
            step = np.round(off[ok] * 2) / 2
            best = max(sorted(set(step)), key=lambda s: share[ok][np.abs(step - s) <= 0.5].sum())
            long = share[ok][np.abs(step - best) <= 0.5].sum()
            if long > 0.2 * (hi[o] - lo[o]):
                out.append(
                    edge
                    + sg
                    * float(
                        np.average(off[ok][np.abs(step - best) <= 0.5], weights=share[ok][np.abs(step - best) <= 0.5])
                    )
                )
                seen.append(True)
                continue
        if H is not None:
            out.append(edge + sg * float(np.clip(((H[:, ax].max() if sg > 0 else H[:, ax].min()) - edge) * sg, 0.6, 9)))
            seen.append(False)
            continue
        out.append(edge + sg * least)
        seen.append(False)
    return x, y, a, out, seen


def ring(x, y, a, box):
    u0, v0, u1, v1 = box
    return back([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], x, y, a)


def gates(R, F, W, T):
    best = []
    for k in range(4):
        a, b = R[k], R[(k + 1) % 4]
        l = float(np.hypot(*(b - a)))
        d = (b - a) / l
        n = np.array([d[1], -d[0]])
        rows = []
        for s in np.arange(2, l - 2, 0.5):
            p = a + d * s
            out = [p + n * o for o in (1, 2, 3.5, 5, 7)]
            hard = look(np.array([q[0] for q in out]), np.array([q[1] for q in out]), "hard")
            hard = np.where(np.isfinite(hard), hard, -9.0)
            way = next((o for o, h in zip((1, 2, 3.5, 5, 7), hard) if h > 0), 12)
            shut = (np.hypot(T[:, 0] - (p + n)[0], T[:, 1] - (p + n)[1]) < 1.4).any() if len(T) else False
            wall = W is not None and shapely.LineString([p + n * 0.4, p + n * 2.5]).intersects(W)
            other = (
                (
                    (
                        shapely.distance(shapely.linestrings(F[:, :4].reshape(-1, 2, 2)), shapely.Point(p + n * 1.5))
                        < 0.6
                    ).any()
                )
                if len(F)
                else False
            )
            rows.append((way + (40 if shut or wall else 0) + (6 if other else 0) + abs(s - l / 2) * 0.04, k, s))
        if rows:
            best.append(min(rows))
    best.sort()
    return [(k, s) for c, k, s in best[:2] if c < 30]


def rows_of(P, tall, seed):
    out = {}
    for a, b in zip(P, P[1:]):
        cut = sorted(
            {0.0, 1.0}
            | {
                float(t)
                for ax in (0, 1)
                if abs(b[ax] - a[ax]) > 1e-6
                for m in range(math.ceil(min(a[ax], b[ax]) / CELL), math.floor(max(a[ax], b[ax]) / CELL) + 1)
                for t in [(m * CELL - a[ax]) / (b[ax] - a[ax])]
                if 0 < t < 1
            }
        )
        for t, u in zip(cut, cut[1:]):
            p, q = a + (b - a) * t, a + (b - a) * u
            m = (p + q) / 2
            i, j = math.floor(m[0] / CELL), math.floor(m[1] / CELL)
            g = np.round(np.clip(np.array([p, q]) * 100 - [i * CELL * 100, j * CELL * 100], 0, CELL * 100)).astype(int)
            if np.hypot(*(g[1] - g[0])) > 8:
                out.setdefault(f"{i},{j}", []).append(
                    [0, int(tall * 100), seed, *g[0].tolist(), *(g[1] - g[0]).tolist()]
                )
    return out


def merge(to, more):
    for k, v in more.items():
        to.setdefault(k, []).extend(v)


def found(O):
    out = []
    spots = []
    for o, t, P in O:
        s = t.get("sport", "")
        ok = (
            t.get("leisure") in ("pitch", "sports_centre")
            and t.get("indoor") != "yes"
            and not t.get("building")
            and t.get("covered") != "yes"
        )
        if not ok or not {"tennis", "pickleball"} & set(s.split(";")):
            continue
        if len(P) < 4:
            if s == "pickleball" and t["leisure"] == "pitch":
                spots.append((*P[0], 0, 0, 0, "pickleball", None))
            continue
        x, y, a, l, w = frame(P)
        area = shapely.Polygon(P).area
        if s == "pickleball":
            (out if area < 140 else []).append((x, y, a, *PICKLE, "pickleball", None))
            continue
        if 185 < area < 300 and l < 26:
            c, s_ = math.cos(a), math.sin(a)
            wide = [
                (x + u * c - v * s_, y + u * s_ + v * c) for u, v in ((-14, -7.5), (14, -7.5), (14, 7.5), (-14, 7.5))
            ]
            seen = hunt(wide, 1, 0)
            score = seen[0][0] if seen else 0
            if score < RULES["hunt"]["seen"]:
                print("no court to see in the photo", o, (round(x), round(y)), round(score, 1))
                continue
            out.append((x, y, a, LONG, WIDE, "tennis", None))
            continue
        if t["leisure"] != "pitch" and s != "tennis":
            continue
        got = hunt(P, 14)
        out += [(hx, hy, ha, LONG, WIDE, "tennis", np.array(P)) for _, hx, hy, ha in got]
        if not got:
            print("no lines found in", o, round(area), (round(x), round(y)))
    keep = []
    for c in sorted(out, key=lambda c: (c[5] != "tennis", c[6] is not None)):
        if not any(k[5] == c[5] and math.hypot(k[0] - c[0], k[1] - c[1]) < 7 for k in keep):
            keep.append(c)
    return keep, spots


def main(osm, city, fences, out):
    O = json.load(open(osm))
    C = json.load(open(city))
    F = segments(json.load(open(fences))["rows"])
    every, spots = found(O)
    tennis = [c for c in every if c[5] == "tennis"]
    small = [c for c in every if c[5] != "tennis"] + spots
    also = {}
    for c in small:
        d = [math.hypot(c[0] - t[0], c[1] - t[1]) for t in tennis]
        k = int(np.argmin(d)) if d else -1
        if k >= 0 and d[k] < 14:
            also[k] = True
        elif c[3]:
            tennis.append(c)
        else:
            print("a pickleball point without a court", (round(c[0]), round(c[1])))
    T = [
        (f["geometry"]["x"], f["geometry"]["y"], f["attributes"])
        for f in C["Parks_Inventory/21"] + C["Parks_Inventory/27"]
    ]
    places = [(*local([[x, y]])[0], a) for x, y, a in T]
    left = list(range(len(tennis)))
    groups = []
    while left:
        g = [left.pop(0)]
        k = 0
        while k < len(g):
            a = tennis[g[k]]
            k += 1
            for m in list(left):
                b = tennis[m]
                turn = abs((a[2] - b[2] + math.pi / 2) % math.pi - math.pi / 2)
                u, v = turned([b[0], b[1]], a[0], a[1], a[2])[0]
                if turn < 0.09 and abs(u) - (a[3] + b[3]) / 2 < 9 and abs(v) - (a[4] + b[4]) / 2 < 8:
                    g.append(m)
                    left.remove(m)
        groups.append(g)
    yards = []
    lines_ = {}
    for g in groups:
        courts = [tennis[k] for k in g]
        x, y = np.mean([c[:2] for c in courts], 0)
        hull = next((c[6] for c in courts if c[6] is not None and shapely.Polygon(c[6]).area < 6000), None)
        if not np.isfinite(look(np.array([x]), np.array([y]), "ground")).all():
            continue
        cx, cy, a, box, seen = bounds(courts, F, hull)
        R = ring(cx, cy, a, box)
        trees, walls = around(cx, cy, 60)
        yard = shapely.Polygon(R)
        near = sorted(((math.hypot(px - x, py - y), q) for px, py, q in places), key=lambda p: p[0])
        info = [q for d, q in near if d < 75]
        say = info[0] if info else {}
        r = max(np.hypot(*(R - [cx, cy]).T)) + 3
        pic = photo(cx, cy, r)
        n = pic.shape[0]
        X, Y = np.meshgrid((np.arange(n) + 0.5) / S + cx - r, cy + r - (np.arange(n) + 0.5) / S)
        inside = lambda q: shapely.contains_xy(q, X.ravel(), Y.ravel()).reshape(n, n)
        rect = lambda c, grow: shapely.Polygon(
            ring(c[0], c[1], c[2], [-c[3] / 2 - grow, -c[4] / 2 - grow, c[3] / 2 + grow, c[4] / 2 + grow])
        )
        body = shapely.unary_union([rect(c, 0.6) for c in courts])
        on = inside(shapely.unary_union([rect(c, -0.5) for c in courts]))
        paint = next((v for k, v in RULES["tone"]["paint"].items() if k in str(say.get("SURFACE_COLOUR", ""))), None)
        apron = tone(pic, inside(yard.buffer(-0.5).difference(body)))
        inner = tone(pic, on, paint)
        if any(math.hypot(px - cx, py - cy) < 9 for px, py in RULES["roof"]):
            print("on a roof", (round(cx), round(cy)))
            continue
        G = gates(R, F, walls, trees)
        seed = int(abs(cx * 7 + cy * 13)) % 9973
        fence = []
        for k in range(4):
            p, q = R[k], R[(k + 1) % 4]
            l = float(np.hypot(*(q - p)))
            d = (q - p) / l
            at = [0.0] + [v for kk, s in G if kk == k for v in (s - RULES["gate"] / 2, s + RULES["gate"] / 2)] + [l]
            fence += [np.array([p + d * at[m], p + d * at[m + 1]]) for m in range(0, len(at), 2)]
        for P in fence:
            merge(lines_, rows_of(P, RULES["fence"]["tennis"], seed))
        name = next((q.get("PARKNAME") or q.get("CLUB") for q in info if q.get("PARKNAME") or q.get("CLUB")), "")
        light = any(str(q.get("LIGHTS", "")).startswith("yes") for q in info)
        yards.append(
            dict(
                name=name.strip(),
                turn=round(a, 4),
                ring=np.round(R, 2).tolist(),
                apron=apron,
                tone=inner,
                light=light,
                fenced=True,
                private="Private" in str(say.get("COURT_TYPE", "")),
                gates=[
                    [
                        round(float(v), 2)
                        for v in (
                            *(R[k] + (R[(k + 1) % 4] - R[k]) / np.hypot(*(R[(k + 1) % 4] - R[k])) * s),
                            math.atan2(*(R[(k + 1) % 4] - R[k])[::-1]),
                        )
                    ]
                    for k, s in G
                ],
                courts=[
                    dict(
                        sport=c[5],
                        at=[round(float(c[0]), 2), round(float(c[1]), 2)],
                        turn=round(float(c[2]), 4),
                        **({"also": "pickleball"} if also.get(k) else {}),
                    )
                    for k, c in zip(g, courts)
                ],
            )
        )
        print(
            yards[-1]["name"] or "-",
            len(courts),
            (round(cx), round(cy)),
            "apron",
            apron,
            "court",
            inner,
            "fence sides",
            sum(seen),
            "gates",
            len(G),
            "walls in it" if walls is not None and yard.intersects(walls) else "",
            say.get("SURFACE_COLOUR", ""),
        )
    json.dump(dict(yards=yards, fences=lines_), open(out, "w"), separators=(",", ":"))
    print(
        len(yards),
        "yards",
        sum(len(y["courts"]) for y in yards),
        "courts",
        sum(len(v) for v in lines_.values()),
        "fence lines",
    )


if __name__ == "__main__":
    main(*sys.argv[1:5])
