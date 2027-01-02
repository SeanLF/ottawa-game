import base64
import functools
import json
import re

import numpy as np
import shapely

import under
from land import CELL, HERE, local, world

RULES = json.loads((HERE / "through.json").read_text())
FILE = HERE / "cache/through3.json"
ROADS = {"service", "residential", "tertiary", "unclassified", "secondary", "living_street"}


def feet(v):
    """A mapped height in metres; feet and inches are written 9'6"."""
    if m := re.fullmatch(r"\s*(\d+)'\s*(?:(\d+)\"?)?\s*", str(v)):
        return int(m[1]) * 0.3048 + int(m[2] or 0) * 0.0254
    return under.number(v, 1.8, 9.0)


def passing(t):
    return (
        "highway" in t
        and (t.get("tunnel") == "building_passage" or t.get("covered") == "yes")
        and t["highway"] != "construction"
    )


def plain(t):
    """An outdoor way on the ground, that the map does not call a passage: a house over it is a gap in the map, not in the city."""
    return (
        "highway" in t
        and not passing(t)
        and t["highway"] not in ("construction", "proposed", "corridor", "platform", "elevator", "steps")
        and all(t.get(k) in (None, "no") for k in ("indoor", "tunnel", "bridge", "area"))
        and t.get("level") is None
        and t.get("layer", "0") == "0"
    )


def across(l, p, t, thin=False):
    """Whether a way goes in at one front of a house and out at the opposite one, not along a wall or over a corner. What the map calls a roof may be thin, like a footbridge between two houses."""
    q = {**RULES["across"], **(RULES["thin"] if thin else {})}
    rim = p.exterior
    most = q["road" if t["highway"] in ROADS else "path"]
    for c in shapely.get_parts(l.intersection(p)):
        if (
            c.geom_type != "LineString"
            or not q["least"] <= c.length <= most
            or rim.distance(c.interpolate(0.5, normalized=True)) < q["deep"]
        ):
            continue
        n = []
        for e in (c.coords[0], c.coords[-1]):
            if rim.distance(shapely.Point(e)) > 0.05:
                break
            s = rim.project(shapely.Point(e))
            a, b = (np.array(rim.interpolate((s + d) % rim.length).coords[0]) for d in (-0.3, 0.3))
            v = b - a
            n.append(np.array([v[1], -v[0]]) / max(1e-9, np.hypot(*v)))
        if len(n) == 2 and n[0] @ n[1] < q["facing"]:
            return True
    return False


def bridging(p, lines, high, near):
    """A house that is nothing but a bridge between its neighbours: long and thin, low, joined at its ends only, and the way crosses its short side."""
    q = RULES["link"]
    c = np.array(shapely.minimum_rotated_rectangle(p).exterior.coords)
    a, b = sorted(np.hypot(*(c[k + 1] - c[k])) for k in (0, 1))
    short = p.area / b
    joined = p.exterior.intersection(near.buffer(0.6)).length / p.exterior.length
    return (
        0 < joined <= (short + 1.2) / (short + b) + q["spare"]
        and p.area <= q["area"]
        and high <= q["high"]
        and b >= q["long"] * short
        and any(abs(g.length - short) <= q["near"] * short for g in lines)
    )


def clear(t, link=False):
    return (
        feet(t.get("maxheight"))
        or feet(t.get("maxheight:physical"))
        or RULES["clear"]["road" if t["highway"] in ROADS else "link" if link else "path"]
    )


def ceiling(t, floor, top, link=False):
    """How high the way through may be: as mapped, but one storey stays on top, or only the roof of a house with one storey."""
    room = top - floor
    return floor + min(
        max(clear(t, link), RULES["head"]), room - (RULES["storey"] if room >= 2 * RULES["storey"] else RULES["slab"])
    )


def half(t):
    return (
        under.number(t.get("width"), 1.2, 14.0) or 0
        if t["highway"] in ROADS
        else max(2.4, under.number(t.get("width"), 1.2, 14.0) or 0)
    ) / 2 or RULES["wide"].get(t["highway"], 4.0) / 2


def longer(l, by):
    """The line drawn out straight at both ends."""
    p = np.array(l.coords)
    a = p[0] - p[1]
    b = p[-1] - p[-2]
    return shapely.LineString([p[0] + a / np.hypot(*a) * by, *p[1:-1], p[-1] + b / np.hypot(*b) * by])


def beside(l, house, lines, tree):
    """Sidewalks and lanes that run through the same house next to a street."""
    q = RULES["beside"]
    u = np.subtract(l.coords[-1], l.coords[0])
    u = u / np.hypot(*u)
    out = []
    for k in tree.query(l, predicate="dwithin", distance=q["far"]):
        m = lines[k][0].intersection(house)
        for c in shapely.get_parts(m):
            if c.geom_type != "LineString" or c.length < 1.5:
                continue
            v = np.subtract(c.coords[-1], c.coords[0])
            n = np.hypot(*v)
            if n > 1 and abs(v @ u) / n > q["turn"]:
                out.append((c, lines[k][1]))
    return out


def strip(l, h, house):
    """The room a way needs inside a house: straight out through the front, cut off at the walls. Without a house: as far as the walls keep people off."""
    q = longer(l, h + 1.5 if house else RULES["out"]).buffer(h, cap_style="flat", join_style="mitre")
    return q.intersection(house) if house else q


def sides(room, house):
    """The edges of the way through that are not in the front of the house, in runs, each with the way outwards; room lies to their left."""
    out = []
    rim = house.boundary.buffer(0.12)
    shapely.prepare(rim)
    for p, n, m in under.edge(room):
        mid = (p + np.roll(p, -1, 0)) / 2
        inner = ~shapely.contains_xy(rim, mid)
        for a, c, w in under.runs(inner):
            if w:
                i = np.arange(a, a + c + 1) % len(p)
                out.append((p[i], m[i]))
    return out


@functools.lru_cache(1)
def ways():
    out = []
    for x in json.loads((HERE / "cache/osm_inner.json").read_bytes())["elements"]:
        if (
            x["type"] == "way"
            and len(x.get("geometry", [])) > 1
            and (passing(x.get("tags", {})) or plain(x.get("tags", {})) or x["id"] in RULES["bored"])
        ):
            out.append(
                (
                    x["id"],
                    x["tags"] if x["id"] not in RULES["bored"] else {**x["tags"], "tunnel": "building_passage"},
                    shapely.LineString(np.array(local([[g["lon"], g["lat"]] for g in x["geometry"]]))),
                )
            )
    return out


@functools.lru_cache(64)
def block(i, j):
    d = json.loads((HERE / f"cache/t34_{i}_{j}.json").read_bytes())
    return d["own"], np.frombuffer(base64.b64decode(d["walls"]), "<f4").reshape(-1, 8)


def tops(own, p):
    """Heights of the lowest and the highest roof of a house, as its block draws it."""
    o, w = block(int(p.centroid.x // CELL), int(p.centroid.y // CELL))
    r = w[w[:, 7] == o.index(own)]
    z = r[:, 5] + r[:, 6]
    return float(z[r[:, 4] == 0].min()), float(z.max())


def groups(hits):
    """Ways and houses that touch each other through a shared house or a shared way."""
    own = {}

    def head(k):
        while own.setdefault(k, k) != k:
            k = own[k]
        return k

    for w, houses in hits.items():
        for h in houses:
            own[head(("h", h))] = head(("w", w))
    out = {}
    [out.setdefault(head(k), []).append(k) for k in list(own)]
    return [([v for c, v in g if c == "w"], [v for c, v in g if c == "h"]) for g in out.values()]


@functools.lru_cache(1)
def crossed():
    """Every way that must get through houses, with those houses; the ones that stay shut with their reason; the ones that touch no house."""
    P, T, *_ = world()
    W = {i: (t, l) for i, t, l in ways()}
    hits = {}
    why = {}
    none = []
    for i, (t, l) in W.items():
        k = [
            int(k)
            for k in T.query(l, predicate="intersects")
            if (
                l.intersection(P[k][1]).length > 0.5
                if passing(t)
                else P[k][2].get("class") != "train_station" and across(l, P[k][1], t, P[k][2].get("class") == "roof")
            )
        ]
        if not k:
            none += [i] * passing(t)
        elif str(i) in RULES["shut"]:
            why[i] = RULES["shut"][str(i)]
        else:
            hits[i] = k
    return W, hits, why, none


def struck(land, list_=None, step=0.5):
    """Where a way still runs into a wall: a spot inside a house with no room around it, or a ceiling under 2.3 m."""
    P = world()[0]
    W, hits, _, _ = crossed()
    rooms = {}
    out = []
    for q in json.loads(FILE.read_bytes()) if list_ is None else list_:
        rooms.setdefault(q["house"], []).append(
            (shapely.union_all([shapely.Polygon(np.reshape(r, (-1, 2))) for r in q["room"]]).buffer(0.1), q["z"])
        )
    for w, hs in hits.items():
        for h in hs:
            for c in shapely.get_parts(W[w][1].intersection(P[h][1])):
                if c.length < step:
                    continue
                p = shapely.get_coordinates(shapely.line_interpolate_point(c, np.arange(step / 2, c.length, step)))
                z = land(p)
                free = np.zeros(len(p), bool)
                for g, top in rooms.get(P[h][0], []):
                    free |= shapely.contains_xy(g, p) & (top - z > 2.3)
                bad = ~free & ~np.isnan(z)
                if bad.any():
                    out.append((float(bad.sum() * step), *p[bad][0], f"way {w} in house {P[h][0]}"))
    return out


def built():
    import soil

    P, T, *_ = world()
    W, hits, why, none = crossed()
    why = dict(why)
    walks = [
        (shapely.LineString(np.array(q[4:]).reshape(-1, 2)), q[3] / 2)
        for q in json.loads((HERE / "cache/st1_walks34.json").read_text())
    ]
    tree = shapely.STRtree([l for l, _ in walks])
    out = []
    for ws, hs in groups(hits):
        for h in hs:
            o, p, _ = P[h]
            mine = [w for w in ws if h in hits[w]]
            body = p.buffer(0)
            ran = []
            lines = []
            tag = max((W[w][0] for w in mine), key=clear)
            try:
                high, peak = tops(o, p)
            except (FileNotFoundError, ValueError):
                why.update({w: f"no block for house {o}" for w in mine})
                continue
            for w in mine:
                t, l = W[w]
                lines.append(l.intersection(p))
                ran.append((l, half(t) + RULES["beside"]["room"]))
                if t["highway"] in ROADS:
                    ran += [(c, r + RULES["beside"]["room"]) for c, r in beside(l, body, walks, tree)]
            room = shapely.unary_union([strip(l, h, body) for l, h in ran])
            others = [P[q][1] for q in T.query(p.buffer(6)) if int(q) not in hs]
            touching = sum(q.distance(p) < 0.6 for q in others)
            roof = P[h][2].get("class") in ("roof", "shelter") or o in RULES["canopies"]
            link = (not roof or touching > 1) and bridging(
                p,
                lines,
                peak - float(soil.drawn(np.array(p.centroid.coords)).max()),
                shapely.unary_union([P[q][1] for q in T.query(p.buffer(2)) if int(q) != h]),
            )
            whole = link or roof or room.area >= RULES["whole"] * p.area
            room = (
                body
                if whole
                else shapely.unary_union(
                    under.whole(
                        room.buffer(0.6, join_style="mitre").buffer(-0.6, join_style="mitre").intersection(body)
                    )
                )
            )
            at = np.concatenate(
                [
                    shapely.get_coordinates(
                        shapely.line_interpolate_point(c, np.linspace(0, c.length, max(2, int(c.length) + 1)))
                    )
                    for g in lines
                    for c in shapely.get_parts(g)
                    if c.length > 0.3
                ]
            )
            floor = float(soil.drawn(at).max())
            z = ceiling(tag, floor, high, link)
            if z - floor < RULES["head"] - 0.01:
                why.update({w: f"house {o} is only {high - floor:.1f} m high" for w in mine})
                continue
            way = shapely.unary_union(
                [
                    room,
                    *[strip(l, h, None) for l, h in ran],
                    *([room.buffer(RULES["out"], join_style="mitre")] if whole else []),
                ]
            ).difference(shapely.unary_union(others).buffer(0.05))
            v, k = under.spread(room, 99.0)
            walls = []
            if not whole:
                walls = [
                    np.round(np.c_[p1, m1, soil.drawn(p1 - m1 * 0.3) - 0.4, np.full(len(p1), z)], 2).ravel().tolist()
                    for p1, m1 in sides(room, body)
                ]
            posts = []
            if roof and not link and touching < 2:
                q = shapely.minimum_rotated_rectangle(p.buffer(-1.2)) if not p.buffer(-1.2).is_empty else p
                c = np.array(q.exterior.coords)[:4]
                e = [c[1] - c[0], c[2] - c[1]]
                n = [max(1, round(np.hypot(*x) / RULES["post"])) for x in e]
                busy = shapely.unary_union([l.buffer(h) for l, h in ran])
                spots = [c[0] + e[0] * a / n[0] + e[1] * b / n[1] for a in range(n[0] + 1) for b in range(n[1] + 1)]
                posts = [
                    [*np.round(s, 2).tolist(), round(float(soil.drawn(s[None])[0]) - 0.3, 2), round(z, 2)]
                    for s in spots
                    if p.contains(shapely.Point(s)) and not busy.contains(shapely.Point(s))
                ]
            lamps = []
            for g in lines:
                for c in shapely.get_parts(g):
                    n = max(1, round(c.length / RULES["lamp"])) if c.length > 1 else 0
                    for a in range(n):
                        lamps.append(
                            np.round(shapely.get_coordinates(c.interpolate((a + 0.5) * c.length / n))[0], 2).tolist()
                        )
            ring = lambda g: [
                np.round(np.array(r.coords), 2).ravel().tolist()
                for q in under.whole(g)
                for r in (q.exterior, *q.interiors)
            ]
            out.append(
                {
                    "ways": sorted(mine),
                    "house": o,
                    "kind": "link" if link else "canopy" if roof else "house",
                    "whole": bool(whole),
                    "z": round(z, 2),
                    "floor": round(floor, 2),
                    "room": ring(room),
                    "open": ring(way),
                    "roof": {"v": np.round(np.c_[v, np.full(len(v), z)], 2).ravel().tolist(), "t": k.ravel().tolist()},
                    "walls": walls,
                    "posts": posts,
                    "lamps": lamps,
                }
            )
    return out, why, none


def served():
    return FILE.read_bytes()


if __name__ == "__main__":
    out, why, none = built()
    FILE.write_text(json.dumps(out, separators=(",", ":")))
    print(
        len(out),
        "houses opened for",
        len({w for q in out for w in q["ways"]}),
        "ways,",
        len(why),
        "shut,",
        len(none),
        "touch no house",
        FILE.stat().st_size,
        "bytes",
    )
    for q in out:
        print(
            q["house"],
            q["kind"],
            "whole" if q["whole"] else "",
            "ways",
            q["ways"],
            "clear",
            round(q["z"] - q["floor"], 1),
            "walls",
            len(q["walls"]),
            "posts",
            len(q["posts"]),
            "at",
            [round(v) for v in q["room"][0][:2]],
        )
    for w, r in sorted(why.items()):
        print("shut", w, r)
