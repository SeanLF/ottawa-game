import json
import sys

import bridges
import numpy as np
import shapely

KEPT = {"Pont de la Chaudière"}  # its side branch has no road in the data, and nobody knows whether cars use it
WALK, TURN, THIN, ROOM, SPECK, THORN, GUTTER, FINE = 2.5, 5.0, 1.5, 3.0, 1.2, 1.5, 0.5, 1.6


def runs(on, long, least=SPECK):
    """Pieces of a ring that are open to a street, without specks: a piece of edge between two open ones that is shorter than a step is open, and then an open piece shorter than that is an edge."""
    on = np.array(on, bool)
    for kind in (False, True):
        if on.all() or not on.any():
            return on
        s = np.flatnonzero(on != np.roll(on, 1))
        for i, j in zip(s, np.r_[s[1:], s[0] + len(on)]):
            k = np.arange(i, j) % len(on)
            if on[i] == kind and long[k].sum() < least:
                on[k] = not kind
    return on


def asphalt(old, roads):
    """The part of a deck's asphalt that lies clearly outside its roads. The room between roads that lie close together is for turning and stays asphalt, and so does a strip too narrow to be a place."""
    road = shapely.union_all(
        [shapely.LineString([p[:2] for p in r["line"]]).buffer(r["wide"] / 2 + GUTTER) for r in roads if r["lanes"]]
    )
    if road.is_empty:
        return shapely.Polygon()
    road = road.buffer(TURN).buffer(-TURN - 0.01)
    free = old.difference(shapely.union_all([shapely.Polygon(g.exterior) for g in shapely.get_parts(road)]))
    found = [
        free.intersection(g.buffer(THIN))
        for g in shapely.get_parts(free.buffer(-THIN).buffer(THIN))
        if not g.buffer(-ROOM).is_empty
    ]
    return shapely.union_all(found) if found else shapely.Polygon()


def split(v, t, near, fine=FINE):
    """The same surface with smaller triangles where `near` says so, without gaps between large and small ones."""
    v = [tuple(p) for p in v]
    t = [tuple(k) for k in t]
    while True:
        P = np.array(v)[:, :2]
        T = np.array(t)
        hit = near(P[T])
        cut = {}
        for k in np.flatnonzero(hit):
            for a, b in zip(t[k], t[k][1:] + t[k][:1]):
                if np.hypot(*(P[a] - P[b])) > fine:
                    cut.setdefault((min(a, b), max(a, b)), None)
        if not cut:
            return np.array(v), np.array(t)
        for a, b in cut:
            cut[a, b] = len(v)
            v.append(tuple((np.array(v[a]) + v[b]) / 2))
        out = []
        for k in t:
            m = [cut.get((min(a, b), max(a, b))) for a, b in zip(k, k[1:] + k[:1])]
            n = sum(q is not None for q in m)
            if n == 0:
                out.append(k)
                continue
            if n == 3:
                out += [(k[0], m[0], m[2]), (k[1], m[1], m[0]), (k[2], m[2], m[1]), tuple(m)]
                continue
            r = next(i for i in range(3) if m[i] is not None and (n == 1 or m[(i + 1) % 3] is not None))
            a, b, c = k[r], k[(r + 1) % 3], k[(r + 2) % 3]
            p, q = m[r], m[(r + 1) % 3]
            out += [(a, p, c), (p, b, c)] if n == 1 else [(p, b, q), (a, p, q), (a, q, c)]
        t = out


def shape(d):
    return shapely.Polygon([p[:2] for p in d["rings"][0]], [[p[:2] for p in r] for r in d["rings"][1:]])


def edges(d):
    """The rings of a deck in steps of a metre: points with the ground beside them, and which steps are open to a street, as built and without specks."""
    out = []
    for ring in d["rings"]:
        r = np.array(ring)
        n = np.maximum(1, np.ceil(np.hypot(*np.diff(r[:, :2], axis=0).T))).astype(int)
        r = np.vstack([*(p + (e - p) * (np.arange(m) / m)[:, None] for p, e, m in zip(r[:-1], r[1:], n)), r[-1:]])
        a, b = r[:-1, :2], r[1:, :2]
        on = bridges.mouth(a, b, d["ends"], range(bridges.CARS), 6.5)
        out.append((r, on, runs(on, np.hypot(*(b - a).T))))
    return out


def away(E, which, p):
    side = [np.stack([r[:-1, :2], r[1:, :2]], 1)[~e[which]] for e in E for r in [e[0]]]
    side = np.concatenate(side)
    return (
        np.minimum(99.0, shapely.distance(shapely.multilinestrings(side), shapely.points(p)))
        if len(side)
        else np.full(len(p), 99.0)
    )


def seam(rows, E, long=1.6, sunk=0.04, most=0.6):
    """The ramps from a deck into its streets: none at a speck, and one at each step that a speck of edge had closed."""
    name = lambda p: tuple(np.round(np.asarray(p[:2], float), 1))
    feet = {name(q[k:]): q[k + 4 : k + 7] for q in rows for k in (0, 7)}
    shut = set()
    out = []
    for n, (r, was, on) in enumerate(E):
        shut |= {(name(r[k]), name(r[k + 1])) for k in np.flatnonzero(was & ~on)}
        foot = bridges.outside(r[:, :2], n, long)
        for k in np.flatnonzero(on & ~was):
            if any(
                np.hypot(q[0] - r[k, 0], q[1] - r[k, 1]) < 0.05
                and np.hypot(q[7] - r[k + 1, 0], q[8] - r[k + 1, 1]) < 0.05
                for q in rows
            ):
                continue
            f, g = (feet.get(name(r[j]), [*foot[j], r[j, 3] - sunk]) for j in (k, k + 1))
            if max(abs(r[k, 2] - f[2]), abs(r[k + 1, 2] - g[2])) < most + sunk:
                out.append([*r[k, :3], 0, *f, *r[k + 1, :3], 0, *g])
    return [list(q) for q in rows if (name(q), name(q[7:])) not in shut] + out


def pruned(d, wide=THORN, least=0.8):
    """A deck without the thorns that joining two outlines leaves on its edge. What is measured along the edge moves with it."""
    q = shape(d)
    if not q.is_valid:
        return d
    firm = q.buffer(-wide / 2, join_style="mitre").buffer(wide / 2, join_style="mitre")
    for g in shapely.get_parts(q.difference(firm)):
        if (
            g.geom_type != "Polygon"
            or max((firm.distance(shapely.Point(p)) for p in g.exterior.coords), default=0) < least
        ):
            continue
        r = np.array(d["rings"][0])
        m = np.r_[0, np.cumsum(np.hypot(*np.diff(r[:, :2], axis=0).T))]
        on = np.array([g.distance(shapely.Point(p)) < 0.01 for p in r[:, :2]])
        k = np.flatnonzero(on)
        if len(k) < 1 or on[0] or (np.diff(k) > 1).any():
            continue
        i, j = k[0] - 1, k[-1] + 1
        cut = shapely.Polygon(r[i : j + 1, :2]).buffer(0)
        past = m[j] - m[i] - np.hypot(*(r[j, :2] - r[i, :2]))
        v, t = clipped(np.array(d["v"]).reshape(-1, 4), np.array(d["t"]).reshape(-1, 3), cut)
        left = np.vstack([r[: i + 1], r[j:]])
        edge = shapely.LineString(left[:, :2])
        d = {
            **d,
            "rings": [left.tolist(), *d["rings"][1:]],
            "aprons": [
                a
                for a in d["aprons"]
                if max(edge.distance(shapely.Point(a[k : k + 2])) for k in (0, 7)) < 0.05
                or min(cut.distance(shapely.Point(a[k : k + 2])) for k in (0, 7)) > 0.05
            ],
            "v": v.ravel().tolist(),
            "t": t.ravel().tolist(),
            **(
                {"open": [[round(float(s - past * (s >= m[k[-1]])), 2) for s in o] for o in d["open"]]}
                if "open" in d
                else {}
            ),
        }
    return d


def clipped(v, t, cut):
    """The surface without this piece."""
    v = [tuple(p) for p in v]
    out = []
    for k in t:
        c = np.array([v[i] for i in k])
        tri = shapely.Polygon(c[:, :2])
        rest = tri.difference(cut)
        if tri.intersection(cut).area < 1e-4:
            out.append(tuple(k))
            continue
        A = np.linalg.inv(np.c_[c[:, :2], np.ones(3)])
        for g in shapely.get_parts(shapely.constrained_delaunay_triangles(rest)) if rest.area > 1e-4 else []:
            p = np.array(g.exterior.coords)[:3]
            p = p if shapely.is_ccw(g.exterior) == shapely.is_ccw(tri.exterior) else p[::-1]
            o = len(v)
            v += [tuple(q) for q in np.c_[p, np.c_[p, np.ones(3)] @ A @ c[:, 2:]]]
            out.append((o, o + 1, o + 2))
    return np.array(v), np.array(out)


def settled(d):
    """A deck with pavement where it lies clearly outside its roads, and with no specks of edge in the middle of a street."""
    if d["name"] in KEPT or d.get("closed") or bridges.walkless(d) or not any(r["lanes"] for r in d["roads"]):
        return d
    d = pruned(d)
    E = edges(d)
    v = np.array(d["v"]).reshape(-1, 4)
    t = np.array(d["t"]).reshape(-1, 3)
    speck = any((was != on).any() for _, was, on in E)
    q = shape(d)
    side = shapely.multilinestrings(np.concatenate([np.stack([r[:-1, :2], r[1:, :2]], 1)[~on] for r, _, on in E]))
    old = q.difference(side.buffer(WALK))
    more = asphalt(old, d["roads"])
    if not speck and more.is_empty:
        return d
    road = old.difference(more.buffer(0.01))
    shapely.prepare(road)

    def beside(p, was):
        return was + (away(E, 2, p) - away(E, 1, p) if speck else 0)

    def rim(p, now):
        if more.is_empty:
            return now
        at = shapely.points(p)
        far, off = shapely.distance(road, at), shapely.distance(more, at)
        return np.where(
            far <= 0.05, np.minimum(now, WALK + off), np.where(off <= WALK + 0.3, np.minimum(now, WALK - far), now)
        )

    curb = shapely.union_all(
        [
            more.boundary.intersection(road.buffer(0.05)),
            *([shapely.Point(r[k, :2]).buffer(3.0) for r, was, on in E for k in np.flatnonzero(was != on)]),
        ]
    )
    curb = curb.intersection(q)
    shapely.prepare(curb)
    v, t = split(v, t, lambda c: shapely.dwithin(curb, shapely.polygons(c), 0.5))
    edge = np.round(np.maximum(0, beside(v[:, :2], v[:, 3])), 2)
    v[:, 3] = np.maximum(0, rim(v[:, :2], edge))
    rows = seam(d["aprons"], E) if speck else [list(a) for a in d["aprons"]]
    p = np.array([a[k : k + 2] for a in rows for k in (0, 7)]).reshape(-1, 2)
    if len(p):
        r = np.maximum(0, rim(p, away(E, 2, p)))
        for k, a in enumerate(rows):
            a[3], a[10] = r[2 * k], r[2 * k + 1]
    return {
        **d,
        "v": np.round(v, 2).ravel().tolist(),
        "t": t.ravel().tolist(),
        **({} if more.is_empty else {"edge": edge.tolist()}),
        "aprons": np.round(np.array(rows), 2).tolist() if rows else [],
    }


if __name__ == "__main__":
    d = json.loads(open(sys.argv[1], "rb").read())
    was = d["decks"]
    d["decks"] = [settled(b) for b in was]
    open(sys.argv[2], "w").write(json.dumps(d, separators=(",", ":")))
    for k, (a, b) in enumerate(zip(was, d["decks"])):
        if a is not b:
            print(
                k,
                a["name"] or "-",
                len(a["v"]) // 4,
                "to",
                len(b["v"]) // 4,
                "points",
                len(a["aprons"]),
                "to",
                len(b["aprons"]),
                "ramps",
            )
