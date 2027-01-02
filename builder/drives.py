import collections
import functools
import json
import math
import pickle

import numpy as np
import shapely
from scipy.spatial import cKDTree

from land import DATA, HERE, local

REACH = 2900
FILE = HERE / "cache/st1_drives.json"
SPEED = {
    "motorway": 90,
    "motorway_link": 55,
    "trunk": 70,
    "trunk_link": 50,
    "primary": 50,
    "primary_link": 45,
    "secondary": 50,
    "secondary_link": 40,
    "tertiary": 45,
    "tertiary_link": 40,
    "unclassified": 40,
    "residential": 35,
    "living_street": 15,
}
TURNS = {"left": 1, "through": 2, "right": 4}
RANK = {
    "motorway": 5,
    "motorway_link": 4,
    "trunk": 5,
    "trunk_link": 4,
    "primary": 4,
    "primary_link": 3,
    "secondary": 3,
    "secondary_link": 2,
    "tertiary": 2,
    "tertiary_link": 1,
    "unclassified": 1,
    "residential": 1,
    "living_street": 0,
}


@functools.lru_cache(1)
def drives():
    import bridges

    d = json.loads(FILE.read_bytes())
    d["ways"] = bridges.boarded(d["ways"], json.loads(bridges.spans())["decks"])
    return json.dumps(d, separators=(",", ":")).encode()


def tidy(p, tol=0.12):
    return [round(float(v), 1) for v in shapely.get_coordinates(shapely.simplify(shapely.LineString(p), tol)).ravel()]


def line(p, off, a, b):
    s = p["s"]
    t = np.unique(np.r_[a, s[(s > a) & (s < b)], b])
    v = lambda q: np.interp(t, s, q)
    return (
        np.c_[v(p["at"][:, 0]), v(p["at"][:, 1])] + np.c_[v(p["normal"][:, 0]), v(p["normal"][:, 1])] * v(off)[:, None]
    )


def tracks(ids, head):
    ways = {}
    used = collections.Counter()
    for e in json.loads((DATA / "paths.json").read_text())["elements"]:
        t = e.get("tags", {})
        if (
            e["type"] == "way"
            and "geometry" in e
            and t.get("tunnel") in (None, "no")
            and (
                t.get("highway") == "cycleway"
                or t.get("highway") == "path"
                and t.get("bicycle") in ("designated", "yes")
            )
        ):
            ways[e["id"]] = e
    keep = []
    for e in ways.values():
        xy = np.array(local([[g["lon"], g["lat"]] for g in e["geometry"]]))
        near = np.hypot(*xy.T) < REACH
        if near.sum() < 2:
            continue
        a, b = np.flatnonzero(near)[[0, -1]]
        keep.append((e["tags"], xy[a : b + 1], e["nodes"][a : b + 1]))
        used.update(e["nodes"][a : b + 1])
    for t, xy, nodes in keep:
        cut = [0] + [k for k in range(1, len(nodes) - 1) if used[nodes[k]] > 1 or nodes[k] in head] + [len(nodes) - 1]
        for i, j in zip(cut, cut[1:]):
            if np.hypot(*np.diff(xy[i : j + 1], axis=0).T).sum() < 1:
                continue
            A, B = (
                ids.setdefault(("net", head[nodes[k]]) if nodes[k] in head else ("osm", nodes[k]), len(ids))
                for k in (i, j)
            )
            yield [
                A,
                B,
                1,
                0 if t.get("oneway") == "yes" else 1,
                1.4,
                17,
                -1,
                int(t.get("bridge") not in (None, "no")),
                2,
                *tidy(xy[i : j + 1], 0.2),
            ]


def middle(r):
    return line(r["p"], r["mid"], r["lo"], r["hi"])


def merged(out, ids, trims):
    arms = collections.defaultdict(list)
    splits = collections.defaultdict(list)
    cars = [k for k, (_, _, v) in enumerate(out) if v[4] >= 0]
    lines = {k: shapely.LineString(middle(out[k][0])) for k in cars}
    half = {k: (out[k][2][0] + out[k][2][1]) * out[k][2][2] / 2 for k in cars}
    for k in cars:
        for end in (0, 1):
            arms[out[k][0]["ends"][end]].append((k, end))

    def flow(k, end):
        r, back, v = out[k]
        return {1, -1} if v[1] else {(1 if end == 0 else -1) * (-1 if back else 1)}

    def way(k, end):
        l = lines[k]
        q = l if end == 0 else shapely.reverse(l)
        a, b = (np.array(q.interpolate(min(v, q.length)).coords[0]) for v in (0, 15))
        return (b - a) / max(np.hypot(*(b - a)), 1e-6)

    for n, A in arms.items():
        if len(A) < 3:
            continue
        for x, (a, ea) in enumerate(A):
            for b, eb in A[x + 1 :]:
                if (
                    a == b
                    or out[a][2][5] != out[b][2][5]
                    or way(a, ea) @ way(b, eb) < 0.848
                    or not flow(a, ea) & flow(b, eb)
                ):
                    continue
                (m, em), (o, eo) = sorted(
                    ((a, ea), (b, eb)),
                    key=lambda v: (out[v[0]][2][4], out[v[0]][2][0] + out[v[0]][2][1], lines[v[0]].length),
                )
                l, g = lines[m], lines[o]
                s = np.arange(0, l.length * 0.7, 2.0)
                p = shapely.line_interpolate_point(l if em == 0 else shapely.reverse(l), s)
                close = shapely.distance(p, g) < half[m] + half[o] - 0.5
                if not close.any():
                    continue
                stop = s[np.flatnonzero(close)[-1]] + 1.0
                if stop < out[m][0]["hold"][em] + 4:
                    continue
                at = g.project(p[np.flatnonzero(close)[-1]])
                far = at if eo == 0 else g.length - at
                far = min(far - 9.0, g.length * 0.85)
                out[m][0]["hold"][em] = max(out[m][0]["hold"][em], stop)
                if far > 14.0:
                    splits[o].append((far if eo == 0 else g.length - far, m, em))
    for o, L in splits.items():
        r, back, v = out[o]
        whole = r["hi"] - r["lo"]
        last = None
        for s, m, em in sorted(L, key=lambda q: q[0]):
            if last is None or s - last[0] > 14:
                n = ids.setdefault(("cut", o, round(s, 1)), len(ids))
                last = (s, n)
                r.setdefault("cuts", []).append((r["lo"] + s * whole / max(lines[o].length, 0.1), n))
                trims[n] += [3.0, 3.0]
            q = out[m][0]
            q["ends"][em]
            q["ends"] = [last[1] if k == em else e for k, e in enumerate(q["ends"])]
            q["halts"], q["turns"] = (
                [None if k == em else h for k, h in enumerate(q[key])] for key in ("halts", "turns")
            )
            trims[last[1]].append(q["hold"][em])
    done = []
    for r, back, v in out:
        if "cuts" not in r:
            done.append((r, back, v))
            continue
        at = [r["lo"], *(c for c, _ in r["cuts"]), r["hi"]]
        names = [r["ends"][0], *(n for _, n in r["cuts"]), r["ends"][1]]
        for k in range(len(at) - 1):
            first, end = k == 0, k == len(at) - 2
            done.append(
                (
                    {
                        **r,
                        "lo": at[k],
                        "hi": at[k + 1],
                        "ends": names[k : k + 2],
                        "hold": [r["hold"][0] if first else 3.0, r["hold"][1] if end else 3.0],
                        **{
                            key: [r[key][0] if first else None, r[key][1] if end else None]
                            for key in ("halts", "turns")
                        },
                    },
                    back,
                    v,
                )
            )
    return done


def lawful(ways, trim):
    from overlap import lanes

    P, U, K = [], [], []
    turn = lambda l: (lambda d: d / np.maximum(np.hypot(*d.T), 1e-6)[:, None])(np.gradient(l, axis=0))
    for k, w in enumerate(ways):
        if w[6] >= 0:
            for m, l in enumerate(lanes(w, trim)):
                if len(l) > 1:
                    P.append(l)
                    U.append(turn(l) * (1 if m >= w[3] else -1))
                    K.append(np.full(len(l), w[7]))
    P, U, K = map(np.concatenate, (P, U, K))
    T = cKDTree(P)
    out = []
    for w in ways:
        if w[6] < 0:
            q = shapely.LineString(np.array(w[9:]).reshape(-1, 2))
            p = shapely.get_coordinates(shapely.line_interpolate_point(q, np.arange(0, q.length + 1e-6, 1.0)))
            if len(p) > 1:
                far, i = T.query(p, distance_upper_bound=1.7)
                on = np.isfinite(far)
                c = np.zeros(len(p))
                c[on] = (U[i[on]] * turn(p)[on]).sum(1) * (K[i[on]] == w[7])
                w = [*w]
                w[2], w[3] = w[2] if (c < -0.7).sum() <= 5 else 0, w[3] if (c > 0.7).sum() <= 5 else 0
                if not w[2] and w[3]:
                    w = [w[1], w[0], w[3], 0, *w[4:9], *np.array(w[9:]).reshape(-1, 2)[::-1].ravel().tolist()]
        out.append(w)
    return out


def built(N, control, cut):
    E, P, at = N["edges"], N["spines"], N["at"]
    ids = {}
    out = []
    trims = collections.defaultdict(list)
    lit = collections.defaultdict(list)
    head = {o: N["head"][n] for n, v in N["nodes"].items() if n in N["head"] for o in v["osm"]}
    for i, e in E.items():
        if e["class"] not in SPEED or i in N["inner"] or e["place"] == "tunnel" or (i, 0) not in at or (i, 1) not in at:
            continue
        n, s0, _, a = at[i, 0]
        _, s1, _, b = at[i, 1]
        p = P[n]
        ends = [(s0, N["head"][a], (i, 0)), (s1, N["head"][b], (i, 1))]
        if s0 > s1:
            ends = ends[::-1]
        lo, hi = ends[0][0], ends[1][0]
        q = next((q for q in p["sections"] if q["from"] - 1e-6 <= (lo + hi) / 2 <= q["to"] + 1e-6), None)
        if q is None or hi - lo < 1.5:
            continue
        L, O = q["lanes"], q["off"]
        go = [k for k, l in enumerate(L) if l["kind"] in ("drive", "bus", "turn") and l["way"]]
        f, g = (sum(L[k]["way"] == w for k in go) for w in (1, -1))
        if not go or min(np.hypot(*p["at"][np.searchsorted(p["s"], [lo, hi]).clip(0, len(p["s"]) - 1)].T)) > REACH:
            continue
        u = (p["s"] >= lo - 1e-6) & (p["s"] <= hi + 1e-6)
        u = u if u.any() else np.arange(len(u)) == np.argmin(abs(p["s"] - lo))
        wide = round(float(np.median((O[go[0]] - O[go[-1] + 1])[u])) / len(go), 2)
        hold = [cut[a][0] if a in cut and N["junction"][c] else 0.0 for _, c, a in ends]
        up = int(e["place"] == "bridge")
        names = [ids.setdefault(("net", c), len(ids)) for _, c, _ in ends]
        bike = {l["way"] for l in L if l["kind"] == "bike"}
        t = e["tags"]
        if RANK[e["class"]] < 2 and p["plaza"][u].mean() > 0.5:
            continue
        ride = (
            0
            if e["class"].startswith(("motor", "trunk"))
            or t.get("bicycle") in ("no", "use_sidepath")
            or {w for w, c in ((1, f), (-1, g)) if c} <= bike
            else 1
        )
        halts = [
            (control.get(c, "none"), c, cut[a][1]) if a in cut and cut[a][1] is not None else None for _, c, a in ends
        ]
        say = lambda w: (lambda v: v if any(v) else None)(
            [sum(TURNS.get(t, 0) for t in L[k].get("turns") or []) for k in go if L[k]["way"] == w]
        )
        row = {
            "turns": [say(-1), say(1)],
            "halts": halts,
            "mid": (O[go[0]] + O[go[-1] + 1]) / 2,
            "p": p,
            "lo": lo,
            "hi": hi,
            "hold": hold,
            "ends": names,
        }
        pace = min(float(e.get("speed") or SPEED[e["class"]]), SPEED[e["class"]] + 10)
        out.append(
            (
                row,
                f == 0,
                [
                    max(f, g) if f == 0 or g == 0 else f,
                    0 if f == 0 or g == 0 else g,
                    wide,
                    pace,
                    RANK[e["class"]],
                    up,
                    ride,
                ],
            )
        )
        for k, l in enumerate(L):
            if l["kind"] == "bike" and l["way"]:
                out.append(
                    (
                        {**row, "turns": [None, None], "mid": (O[k] + O[k + 1]) / 2},
                        l["way"] == -1,
                        [1, 0, 1.4, 17, -1, up, 2],
                    )
                )
        for name, h in zip(names, hold):
            trims[name].append(h)
        for (s, c, a), h in zip(ends, hold):
            if control.get(c) == "signals":
                stop = cut[a][1] if a in cut and cut[a][1] is not None else h
                d = 1 if s == lo else -1
                j = lambda s: np.array(
                    [np.interp(s, p["s"], p["at"][:, q] + p["normal"][:, q] * row["mid"]) for q in (0, 1)]
                )
                lit[c].append((j(s), j(s + d * stop), RANK[e["class"]], len(go), j(s + d * (h + 8)) - j(s + d * h)))
    out = merged(out, ids, trims)
    trims = collections.defaultdict(list)
    for r, *_ in out:
        for n, h in zip(r["ends"], r["hold"]):
            trims[n].append(h)
    held = {ids[key] for key in ids if key[0] == "cut" or key[0] == "net" and control.get(key[1]) == "signals"}
    least = {k: min(v) if k in held or min(v) == 0 else max(min(v), min(max(v), 14.0)) for k, v in trims.items()}
    ways = []
    stops = []
    turns = []
    for r, back, rest in out:
        a, b = (max(0.0, h - least[n]) for h, n in zip(r["hold"], r["ends"]))
        most = (r["hi"] - r["lo"]) * 0.75
        xy = line(r["p"], r["mid"], r["lo"] + min(a, most), r["hi"] - min(b, most))
        ends = r["ends"]
        for k, (h, cutoff) in enumerate(zip(r["halts"], (min(a, most), min(b, most)))):
            if h and rest[1 if (k == 1) == back else 0]:
                stops.append((len(ways), int((k == 1) != back), h[0], h[1], round(float(max(0, h[2] - cutoff)), 1)))
        for k, t in enumerate(r["turns"]):
            if t:
                turns.append([len(ways), int((k == 1) != back), t[::-1] if back else t])
        ways.append([*(ends[::-1] if back else ends), *rest, *tidy(xy[::-1] if back else xy)])
    ways += list(tracks(ids, head))
    trim = [round(float(least.get(k, 0)), 1) for k in range(len(ids))]
    ways = lawful(ways, trim)
    spots = [(np.mean([a[0] for a in v], axis=0), v) for v in lit.values()]
    group = np.arange(len(spots))
    at_ = np.array([s for s, _ in spots])
    for a, b in cKDTree(at_).query_pairs(26):
        group[group == group[b]] = group[a]
    lights = []
    names = list(lit)
    which = {}
    for g in sorted(set(group)):
        for k in np.flatnonzero(group == g):
            which[names[k]] = len(lights)
        arms = [a for k in np.flatnonzero(group == g) for a in spots[k][1]]
        c = np.mean([a[1] for a in arms], axis=0)
        r = max(np.hypot(*(a[1] - c)) for a in arms)
        w = max(arms, key=lambda a: (a[2], a[3]))[4]
        lights.append(
            [
                round(float(c[0]), 1),
                round(float(c[1]), 1),
                round(float(np.clip(r + 0.6, 6, 45)), 1),
                round(math.atan2(w[1], w[0]) % math.pi, 3),
            ]
        )
    kept = []
    for w, end, how, c, d in stops:
        l = which.get(c, -1) if how == "signals" else -1
        if l >= 0:
            q = np.array(ways[w][9:]).reshape(-1, 2)
            x, y, r, _ = lights[l]
            if (np.hypot(*(q[[0, -1]] - [x, y]).T) < r).all():
                continue
        kept.append([w, end, l, d])
    for w, end, l, d in kept:
        if l >= 0:
            q = shapely.LineString(np.array(ways[w][9:]).reshape(-1, 2))
            at_ = q.interpolate(q.length - d if end else d)
            lights[l][2] = round(max(lights[l][2], math.dist(at_.coords[0], lights[l][:2]) + 0.3), 1)
    return {"ways": ways, "trim": trim, "lights": lights, "stops": kept, "turns": turns}


def say(d):
    L = collections.Counter(w[6] for w in d["ways"])
    arms = collections.Counter(k for w in d["ways"] if w[6] >= 0 for k in w[:2])
    print(
        len(d["ways"]),
        "ways",
        len(d["trim"]),
        "nodes",
        len(d["lights"]),
        "lit crossings",
        dict(L),
        "bridges",
        sum(w[7] for w in d["ways"]),
        "one way",
        sum(w[3] == 0 for w in d["ways"]),
        "road ends",
        sum(v == 1 for v in arms.values()),
        len(d.get("stops", [])),
        "stop lines, trim median",
        round(float(np.median([t for t in d["trim"] if t])), 1),
    )


if __name__ == "__main__":
    N = pickle.loads((HERE / "cache/st1_net.pkl").read_bytes())
    _, control, cut = pickle.loads((HERE / "cache/st1_cross.pkl").read_bytes())
    d = built(N, control, cut)
    FILE.write_text(json.dumps(d, separators=(",", ":")))
    say(d)
    print(round(FILE.stat().st_size / 1e6, 2), "MB")
