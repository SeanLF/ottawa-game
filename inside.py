import functools, json, math

import numpy as np
import shapely
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.ops import linemerge, polylabel, unary_union

import indoor
from land import world

CLOSED = {"back", "toilets", "empty"}
STREETS = {"street"}
RUN = 7.9
HALF = 1.1
FRONT = 0.9
BAY = 3.2
OPEN = 1.5


def poly(p):
    return Polygon(p["outer"], p["holes"]).buffer(0)


def parts(g, kind):
    return [q for q in getattr(g, "geoms", [g]) if q.geom_type == kind and not q.is_empty]


def plates(g):
    return [{"outer": pts(p.exterior)[:-1], "holes": [pts(h)[:-1] for h in p.interiors]} for p in parts(g, "Polygon") if p.area > 0.3]


def pts(line):
    return [[round(x, 2), round(y, 2)] for x, y in line.coords]


def segments(g, least=0.12):
    out = []
    for l in parts(linemerge(g) if g.geom_type == "MultiLineString" else g, "LineString"):
        c = pts(l)
        out += [[*a, *b] for a, b in zip(c, c[1:]) if math.dist(a, b) > least]
    return out


def ramp(link, floor):
    a, b = (np.array(link[k]) for k in ("low", "high"))
    way = (b - a) / np.hypot(*(b - a))
    long = max(RUN, link["length"])
    best = None
    for low, high in ((a, a + way * long), (b - way * long, b), ((a + b) / 2 - way * long / 2, (a + b) / 2 + way * long / 2)):
        good = sum(floor[l].contains(Point(p + way * s * d)) for l, p, s in ((link["levels"][0], low, -1), (link["levels"][1], high, 1)) for d in (0.6, 1.4))
        if best is None or good > best[0]:
            best = good, low, high
    good, low, high = best
    return {"levels": link["levels"], "low": low, "high": high, "way": way, "good": good}


def landing(p, way, long=2.2, wide=1.5):
    side = np.array([-way[1], way[0]]) * wide
    return Polygon([p - side, p + side, p + side + way * long, p - side + way * long])


def label(shape):
    big = max(parts(shape, "Polygon"), key=lambda p: p.area)
    p = polylabel(big, 0.3)
    return [round(p.x, 2), round(p.y, 2)]


def along(at, way, lo, hi, half):
    a, b = np.array(at) + way * lo, np.array(at) + way * hi
    side = np.array([-way[1], way[0]]) * half
    return Polygon([a - side, a + side, b + side, b - side])


def seat(at, d, n, hall):
    free = [t for t in np.arange(-14, 14.01, 0.25) if hall.contains(Point(at + d * t - n)) and hall.boundary.distance(Point(at + d * t)) < 0.9]
    runs = []
    for t in free:
        if runs and t - runs[-1][1] < 0.3:
            runs[-1][1] = t
        else:
            runs.append([t, t])
    lo, hi = min(runs, key=lambda r: max(r[0], -r[1], 0) + 100 * (r[1] - r[0] < 2 * OPEN + 1))
    half = min(BAY, (hi - lo) / 2 - 0.3)
    return at + d * min(max(0, lo + half + 0.3), hi - half - 0.3), half


def way_in(rise):
    return round(4.2 if rise > 1 else max(2.0, abs(rise) * 10), 2)


def lines(level, floor, names, base):
    at, out = {}, []
    net = unary_union([LineString(w) for w in level["walks"] if len(w) > 1])
    for l in parts(net, "LineString"):
        l = l.intersection(floor)
        for q in parts(l, "LineString"):
            if q.length < 1.5:
                continue
            c = pts(q)
            a, b = (at.setdefault(tuple(c[k]), len(at)) for k in (0, -1))
            wide = np.mean([floor.boundary.distance(q.interpolate(t, normalized=True)) for t in np.linspace(0.1, 0.9, 7)])
            out.append([1 if wide > 2.8 else 0, a, b, 40 if wide > 2.8 else 12, *(v for p in c for v in p)])
    return out


@functools.lru_cache(1)
def inside():
    data = json.loads(indoor.indoor())
    mall = data["buildings"][0]
    outline = unary_union([poly(p) for p in mall["outline"]])
    halls = {l["level"]: unary_union([poly(p) for p in l["corridors"]]) for l in mall["levels"]}
    ramps = [ramp(k, halls) for k in mall["links"] if k["type"] == "escalator"]
    holes, stories = {l["level"]: unary_union([poly(p) for p in l["voids"]]) if l["voids"] else MultiPolygon() for l in mall["levels"]}, []
    for r in ramps:
        l = r["levels"][1]
        line = LineString([r["low"] - r["way"] * 0.4, r["high"]])
        holes[l] = holes[l].union(line.buffer(HALF + 0.12, cap_style="flat")).difference(landing(r["high"], r["way"]))
    for r in ramps:
        l = r["levels"][0]
        holes[l] = holes[l].difference(landing(r["low"], -r["way"]))
    doors, taken = [], []
    for e in sorted(mall["entrances"], key=lambda e: not e["main"]):
        if e["to"] not in STREETS or any(math.dist(e["at"], t) < 6 for t in taken):
            continue
        taken.append(e["at"])
        ring = outline.exterior if outline.geom_type == "Polygon" else max(outline.geoms, key=lambda p: p.area).exterior
        at = ring.interpolate(ring.project(Point(e["at"])))
        c = np.array(ring.coords)
        k = int(np.argmin([LineString(c[i:i + 2]).distance(at) for i in range(len(c) - 1)]))
        d = (c[k + 1] - c[k]) / np.hypot(*(c[k + 1] - c[k]))
        n = np.array([d[1], -d[0]])
        if outline.contains(Point(at.x + n[0] * 0.5, at.y + n[1] * 0.5)):
            n = -n
        roads = [(l.distance(at), t.get("name")) for l, t in world()[2] if t.get("name") and t["highway"] in ("primary", "secondary", "tertiary", "residential", "unclassified")]
        spot, half = seat(np.array([at.x, at.y]), d, n, halls[e["level"]])
        street, floor = indoor.ground(*(spot + n * (FRONT + 0.4))), next(l["floor"] for l in mall["levels"] if l["level"] == e["level"])
        doors.append({"at": [round(float(v), 2) for v in spot], "out": [round(float(v), 4) for v in n], "level": e["level"], "street": street, "to": min(roads)[1], "half": round(float(half), 2), "run": way_in(floor - street)})
    for l in mall["levels"]:
        k = l["level"]
        hole = holes[k].intersection(halls[k])
        ways_in = unary_union([along(d["at"], np.array(d["out"]), -d["run"], 0.5, OPEN) for d in doors if d["level"] == k] or [MultiPolygon()])
        floor = halls[k].difference(holes[k]).difference(ways_in)
        over = holes[k + 1] if k + 1 in holes else MultiPolygon()
        fronts, rooms = [], []
        for r in l["rooms"]:
            shape = Polygon(r["poly"]).buffer(0)
            front = unary_union([LineString(f) for f in r["fronts"]]) if r["fronts"] else LineString()
            fronts.append(front)
            inner = shape.buffer(-0.07, join_style="mitre")
            solid = unary_union([p.exterior for p in parts(inner, "Polygon")]).difference(front.buffer(0.1, cap_style="flat")) if not inner.is_empty else LineString()
            door = r.get("door")
            shut = r["group"] in CLOSED or not door
            gap = LineString([door["a"], door["b"]]) if door else None
            glass = front.difference(gap.buffer(0.06, cap_style="flat")) if gap else front
            rooms.append({"name": r["name"], "kind": r["kind"], "group": r["group"], "area": r["area"], "at": label(shape), "floor": plates(shape), "solid": segments(solid), "glass": segments(glass), "front": segments(front), "door": [*door["a"], *door["b"]] if door else None, "shut": shut})
        gates = unary_union([along(d["at"], np.array(d["out"]), -0.5, 0.5, d["half"]) for d in doors if d["level"] == k] or [MultiPolygon()])
        plain = halls[k].boundary.difference(unary_union(fronts).buffer(0.2)).difference(gates)
        open_ends = unary_union([landing(r["high"] - r["way"] * 0.3, r["way"], 1.2, HALF + 0.1) for r in ramps if r["levels"][1] == k] or [MultiPolygon()])
        rail = unary_union([p.exterior for p in parts(hole, "Polygon")]).difference(open_ends).difference(halls[k].boundary.buffer(0.15)) if not hole.is_empty else LineString()
        stories.append({"level": k, "floor": l["floor"], "ceiling": l["ceiling"], "plates": plates(floor), "over": plates(halls[k].difference(over)), "holes": plates(hole), "walls": segments(plain), "rails": segments(rail), "rooms": rooms, "ways": lines(l, floor, None, 0)})
    ramps = [{"levels": r["levels"], "low": [round(float(v), 2) for v in r["low"]], "high": [round(float(v), 2) for v in r["high"]], "good": int(r["good"])} for r in ramps]
    return json.dumps({"name": mall["name"], "outline": [pts(p.exterior) for p in parts(outline, "Polygon")], "half": HALF, "doors": doors, "ramps": ramps, "stories": stories, "look": data["look"]}, separators=(",", ":"), ensure_ascii=False).encode()


if __name__ == "__main__":
    b = inside()
    d = json.loads(b)
    print(len(b) // 1000, "kB", d["doors"], *d["ramps"], sep="\n")
    for s in d["stories"]:
        print(s["level"], "plates", len(s["plates"]), "over", len(s["over"]), "holes", len(s["holes"]), "walls", len(s["walls"]), "rails", len(s["rails"]), "rooms", len(s["rooms"]), "shut", sum(r["shut"] for r in s["rooms"]), "ways", len(s["ways"]))
