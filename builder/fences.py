import collections
import functools
import json
import math
import os

import bridges
import numpy as np
import place
import shapely
from land import CELL, HERE, MX, MY, world

import drawn

STEP = 0.4
LEAST = 1.6
PANEL = 2.4
FRONT = 9.0
SAME = 2.5
SHORT = 0.6
CITY = {"wood": "wood", "chainlink": "mesh", "wire": "bars", "unknown": "bars"}
TAGS = {
    "chain_link": "mesh",
    "wire_mesh": "mesh",
    "metal": "bars",
    "bars": "bars",
    "railing": "bars",
    "wire": "bars",
    "wood": "wood",
    "pole": "wood",
    "stone": "stone",
    "concrete": "stone",
    "iron": "bars",
    "brick": "stone",
    "dry_stone": "stone",
    "split_rail": "wood",
}
HIGH = {"wood": 1.8, "mesh": 1.5, "bars": 1.24, "stone": 0.98}
NOMINAL = {
    "fence_board": 1.8,
    "fence_slat": 1.65,
    "fence_low": 1.0,
    "fence_bars": 1.24,
    "fence_mesh": 1.55,
    "wall_stone": 0.98,
}


def surveyed():
    for f in json.loads((HERE / "cache/city_fences.json").read_text()):
        for p in f["geometry"]["paths"]:
            q = np.array(p, float)[:, :2] - [MX, MY]
            if len(q) > 1 and np.abs(q).max() < 3000:
                yield shapely.LineString(q).simplify(0.05), CITY[f["attributes"]["FEAT_NAME"]], None


def number(t, most=4.0):
    try:
        return min(most, max(0.5, float(t.split()[0])))
    except (ValueError, IndexError):
        return None


def told():
    for id_, t, p in json.loads((HERE / "cache/osm_all.json").read_text()):
        b = t.get("barrier")
        if (
            b not in ("fence", "wall")
            or len(p) < 2
            or t.get("layer", "0") != "0"
            or t.get("location") == "underground"
            or t.get("tunnel")
            or t.get("bridge")
        ):
            continue
        sort = TAGS.get(t.get("fence_type", ""), TAGS.get(t.get("material", ""), TAGS.get(t.get("wall", ""))))
        yield shapely.LineString(p), sort or ("stone" if b == "wall" else None), number(t.get("height", ""))


def gathered():
    old = list(surveyed())
    T = shapely.STRtree([l for l, _, _ in old])
    out = []
    new = []
    for l, sort, high in told():
        if sort is None:
            near = T.query(l, predicate="dwithin", distance=SAME)
            c = collections.Counter()
            [c.update({old[k][1]: old[k][0].length}) for k in near]
            sort = c.most_common(1)[0][0] if c else "bars"
        new.append((l, sort, high))
    N = [l.buffer(SAME) for l, _, _ in new]
    NT = shapely.STRtree(N)
    for l, sort, high in old:
        k = NT.query(l, predicate="intersects")
        rest = l.difference(shapely.union_all([N[q] for q in k])) if len(k) else l
        out += [
            (g, sort, high) for g in getattr(rest, "geoms", [rest]) if g.geom_type == "LineString" and g.length > LEAST
        ]
    return new + out


@functools.lru_cache(None)
def paths(i, j):
    b = drawn.block(i, j)
    return (shapely.STRtree(b["lanes"]), b["wide"]) if b is not None and len(b["lanes"]) else (None, None)


def forbidden():
    foot, Ft, road, Rt = place.lines()
    P, T, *_ = world()
    D = shapely.STRtree([shapely.Point(q) for q in place.doors()])
    B, G, BT = bridges.cover()
    O = np.array(
        [(x, y, r) for x, y, r, c in place.others() if c < 2] + [(x, y, r) for x, y, r in place.marks()]
    ).reshape(-1, 3)
    near = shapely.STRtree(shapely.points(O[:, :2]))
    graves = [
        s.buffer(25) for i, t, s in place.known() if t.get("memorial") == "war_memorial" or t.get("historic") == "tomb"
    ]
    W = shapely.STRtree(graves)
    houses = [p for _, p, _ in P]
    HT = shapely.STRtree([h.buffer(-0.15) for h in houses])

    def look(p, solids):
        at = shapely.points(p)
        bad = np.zeros(len(p), bool)
        f, ok = drawn.sample(p, ("road", "pave", "wet", "turf"))
        bad |= ~ok | (f["road"] > -0.7) | (f["pave"] > 0.05) | (f["wet"] > -0.5)
        for tree, how, reach in (
            (Ft, "dwithin", 0.9),
            (D, "dwithin", 1.3),
            (BT, "intersects", None),
            (W, "intersects", None),
            (HT, "intersects", None),
        ):
            bad[np.unique(tree.query(at, predicate=how, **({} if reach is None else {"distance": reach}))[0])] = True
        i, j = near.query(at, predicate="dwithin", distance=25.0)
        hit = np.hypot(*(p[i] - O[j, :2]).T) < O[j, 2] + 0.5
        bad[np.unique(i[hit])] = True
        S, ST = solids
        i, j = ST.query(at, predicate="dwithin", distance=2.0)
        hit = np.hypot(*(p[i] - S[j, :2]).T) < S[j, 2] + 0.2
        bad[np.unique(i[hit])] = True
        cells = np.floor(p / CELL).astype(int)
        for c in np.unique(cells, axis=0):
            tree, wide = paths(*map(int, c))
            if tree is not None:
                q = np.flatnonzero((cells == c).all(1))
                i, j = tree.query(at[q], predicate="dwithin", distance=float(wide.max()) + 0.4)
                hit = shapely.distance(at[q][i], tree.geometries[j]) < wide[j] + 0.4
                bad[q[np.unique(i[hit])]] = True
        return bad

    return look


def runs(l, look, solids):
    n = max(2, int(round(l.length / STEP)) + 1)
    s = np.linspace(0, l.length, n)
    p = shapely.get_coordinates(shapely.line_interpolate_point(l, s))
    bad = look(p, solids)
    ok = np.flatnonzero(~bad)
    for part in np.split(ok, np.flatnonzero(np.diff(ok) > 1) + 1) if len(ok) else ():
        a, b = s[part[0]], s[part[-1]]
        if b - a < LEAST:
            continue
        c = shapely.get_coordinates(l)
        at = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]
        mid = c[(at > a + 0.05) & (at < b - 0.05)]
        yield np.r_[shapely.get_coordinates(l.interpolate(a)), mid, shapely.get_coordinates(l.interpolate(b))]


def posts(c):
    out = [c[0]]
    for a, b in zip(c[:-1], c[1:]):
        d = np.hypot(*(b - a))
        n = max(1, int(round(d / PANEL)))
        out += [a + (b - a) * (k + 1) / n for k in range(n)]
    return np.array(out)


def shape(sort, high, front, sd):
    if sort == "wood":
        return (
            ("fence_low", 1.0)
            if front and high is None
            else ("fence_slat" if sd % 4 == 0 else "fence_board", high or 1.8)
        )
    name = {"mesh": "fence_mesh", "bars": "fence_bars", "stone": "wall_stone"}[sort]
    return name, high or NOMINAL[name]


def rows(things):
    K = {k["name"]: k for k in place.kinds()}
    S = np.array(
        [
            (r[1] + math.cos(r[3]) * a - math.sin(r[3]) * b, r[2] + math.sin(r[3]) * a + math.cos(r[3]) * b, q * r[6])
            for r in things
            if K[r[0]]["city"] < 2
            for a, b, q in K[r[0]]["solid"]
        ]
    ).reshape(-1, 3)
    solids = (S, shapely.STRtree(shapely.points(S[:, :2])))
    look = forbidden()
    P, T, L, Lt, *_ = world()
    streets = [
        l
        for l, t in L
        if t["highway"] in {"residential", "tertiary", "secondary", "primary", "unclassified", "living_street"}
    ]
    RT = shapely.STRtree(streets)
    out = []
    km = collections.Counter()
    was = 0.0
    for l, sort, high in gathered():
        was += l.length
        for c in runs(l, look, solids):
            sd = place.seed(round(float(c[0][0]), 1), round(float(c[0][1]), 1))
            m = c.mean(0)
            name, h = shape(sort, high, len(RT.query(shapely.Point(m), predicate="dwithin", distance=FRONT)) > 0, sd)
            c = shapely.get_coordinates(shapely.LineString(c).simplify(0.06))
            out.append([name, round(h / NOMINAL[name], 2), sd, *np.round(c, 2).ravel().tolist()])
            km[name] += float(np.hypot(*np.diff(c, axis=0).T).sum())
    print(
        f"{was / 1000:.0f} km of fences and walls known, {sum(km.values()) / 1000:.0f} km stand:",
        {k: round(v / 1000, 1) for k, v in km.most_common()},
        len(out),
        "runs",
        flush=True,
    )
    return out


def cut(c):
    l = shapely.LineString(np.reshape(c, (-1, 2)))
    a, b, e, f = l.bounds
    for i in range(int(a // CELL), int(e // CELL) + 1):
        for j in range(int(b // CELL), int(f // CELL) + 1):
            g = l.intersection(shapely.box(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL))
            for p in getattr(g, "geoms", [g]):
                if p.geom_type == "LineString" and p.length >= SHORT:
                    yield i, j, shapely.get_coordinates(p)


def packed(lines, names):
    out = collections.defaultdict(list)
    for name, tall, sd, *c in lines:
        for i, j, p in cut(c):
            q = np.round(p * 100 - [i * CELL * 100, j * CELL * 100]).astype(int)
            q = q[np.r_[True, np.any(np.diff(q, axis=0) != 0, axis=1)]]
            out[f"{i},{j}"].append(
                [names.index(name), round(tall * 100), sd, *np.r_[q[:1], np.diff(q, axis=0)].ravel().tolist()]
            )
    return dict(sorted(out.items()))


def write():
    from furniture import KIT, LINES

    made = json.loads((HERE / "cache/fences.json").read_text())
    names = sorted({r[0] for r in made})
    out = {"names": names, "rows": packed(made, names)}
    k = KIT / f"tmp_{os.getpid()}"
    k.write_text(json.dumps(out, separators=(",", ":")))
    os.replace(k, KIT / LINES)
    print(
        LINES,
        sum(map(len, out["rows"].values())),
        "lines in",
        len(out["rows"]),
        "blocks",
        (KIT / LINES).stat().st_size // 1000,
        "kB",
    )


if __name__ == "__main__":
    k = HERE / "cache/fences.json"
    things = json.loads((HERE / "cache/rows_out.json").read_text())
    k.write_text(json.dumps(rows(things), separators=(",", ":")))
    write()
