"""The beaches of both cities and every volleyball net: the sand and its name from OpenStreetMap, the waterline from the water that the page draws. A lifeguard's chair and nets that no map places are marked as a guess."""

import json
import math

import numpy as np
import shapely
from region import KEEP
from squares import flat, shapes

from far import OUT

NAME = "beaches-1.json"
SHORE = 15
LEAST = 25
COURT = (16, 8)
GAP = (22, 13)


def polygons(g):
    return [p for p in shapely.get_parts(g) if p.geom_type == "Polygon"]


def mapped():
    import osmium

    sand = []
    courts = []
    guards = []
    to = flat()
    for o in (
        osmium.FileProcessor(str(KEEP / "ottawa.osm.pbf"), osmium.osm.NODE | osmium.osm.WAY | osmium.osm.RELATION)
        .with_locations()
        .with_areas()
        .with_filter(osmium.filter.KeyFilter("natural", "sport", "emergency"))
    ):
        t = {k.k: k.v for k in o.tags}
        volley = bool({"beachvolleyball", "volleyball"} & set(t.get("sport", "").split(";")))
        if o.is_area():
            g = shapely.union_all(
                [
                    shapely.make_valid(shapely.Polygon(to(*np.array([(n.lon, n.lat) for n in r]).T)))
                    for r in o.outer_rings()
                ]
            )
        elif o.is_node():
            g = shapely.Point(to(np.array([o.lon]), np.array([o.lat]))[0])
        else:
            continue
        if t.get("natural") == "beach" and o.is_area():
            sand.append((t.get("name", ""), volley, g))
        elif volley and t.get("leisure") == "pitch":
            courts.append(g)
        elif t.get("emergency") in ("lifeguard", "lifeguard_tower", "lifeguard_platform"):
            guards.append(g)
    return sand, courts, guards


def nets_in(g):
    """Middle and direction of every net of a pitch; the net stands across the long side. A large pitch holds several courts side by side."""
    if g.geom_type == "Point":
        return [(g.x, g.y, 0.0)]
    P = np.array(g.minimum_rotated_rectangle.exterior.coords)[:4]
    e = [P[1] - P[0], P[2] - P[1]]
    k = int(np.hypot(*e[1]) > np.hypot(*e[0]))
    l, w = np.hypot(*e[k]), np.hypot(*e[1 - k])
    u, v = e[k] / max(l, 0.1), e[1 - k] / max(w, 0.1)
    a, b = max(1, min(3, int(l // GAP[0]))), max(1, min(4, int(w // GAP[1])))
    m = P.mean(0)
    return [
        (*(m + u * (i - (a - 1) / 2) * l / a + v * (j - (b - 1) / 2) * w / b), math.atan2(v[1], v[0]) % math.pi)
        for i in range(a)
        for j in range(b)
    ]


def waterline(sand, water):
    """The edge of the water along the sand, with the water on the left of its direction."""
    edge = shapely.intersection(shapely.boundary(water), shapely.buffer(sand, SHORE))
    edge = shapely.line_merge(edge) if edge.geom_type == "MultiLineString" else edge
    out = []
    for l in shapely.get_parts(edge):
        if l.geom_type != "LineString" or l.length < LEAST:
            continue
        l = shapely.simplify(l, 0.3)
        p, q = l.interpolate(l.length / 2 - 0.2), l.interpolate(l.length / 2 + 0.2)
        left = shapely.Point(p.x - (q.y - p.y) * 3, p.y + (q.x - p.x) * 3)
        out.append(l if water.contains(left) else l.reverse())
    return sorted(out, key=lambda l: -l.length)


def inland(line, at, back):
    """A place `back` metres from the water, and the direction to the water."""
    p, q = line.interpolate(at - 1), line.interpolate(at + 1)
    ux, uy = q.x - p.x, q.y - p.y
    n = math.hypot(ux, uy)
    m = line.interpolate(at)
    return m.x + uy / n * back, m.y - ux / n * back, math.atan2(ux / n, -uy / n)


def guessed(sand, shore, many):
    """Courts on the sand where the map names volleyball but draws none: as far from the water as the sand allows."""
    line = shore[0]
    room = shapely.buffer(sand, -7)
    out = []
    for back in (34, 28, 22, 16):
        for s in np.arange(12, line.length - 12, GAP[1] + 2):
            x, y, turn = inland(line, s, back)
            if room.contains(shapely.Point(x, y)) and all(math.hypot(x - a, y - b) > GAP[1] for a, b, _ in out):
                out.append((x, y, turn % math.pi))
            if len(out) == many:
                return out
    return out


def main():
    R, G = shapes("water", "subtype", "class")
    wet = [p for r, g in zip(R, G) if r["subtype"] != "physical" and r["class"] != "wastewater" for p in polygons(g)]
    tree = shapely.STRtree(wet)
    sand, courts, guards = mapped()
    nets = [(*n, 0) for g in courts for n in nets_in(g)]
    out = []
    for name, volley, g in sand:
        near = tree.query(shapely.buffer(g, 60))
        water = (
            shapely.union_all(
                [
                    shapely.intersection(shapely.make_valid(wet[k]), shapely.box(*shapely.buffer(g, 200).bounds))
                    for k in near
                ]
            )
            if len(near)
            else None
        )
        shore = waterline(g, water) if water is not None else []
        if not shore:
            continue
        dry = shapely.simplify(shapely.difference(g, water), 0.4)
        dry = max(polygons(dry), key=lambda p: p.area, default=None)
        if dry is None or dry.area < 300:
            continue
        real = [(p.x, p.y) for p in guards if dry.distance(p) < 25]
        line = shore[0]
        chairs = (
            [(*inland(line, line.length / 2, 4.5), 1)]
            if not real
            else [
                (x, y, inland(line, min(max(line.project(shapely.Point(x, y)), 1.1), line.length - 1.1), 0)[2], 0)
                for x, y in real
            ]
        )
        here = [n for n in nets if dry.distance(shapely.Point(n[:2])) < 25]
        if volley and not here:
            here = [(*n, 1) for n in guessed(dry, shore, 2)]
            nets += here
        x0, y0, x1, y1 = shapely.total_bounds(shapely.MultiLineString(shore))
        a0, b0, a1, b1 = dry.bounds
        ring = lambda c: [[round(float(x), 1), round(float(y), 1)] for x, y in c]
        out.append(
            {
                "name": name,
                "x": round((min(x0, a0) + max(x1, a1)) / 2, 1),
                "y": round((min(y0, b0) + max(y1, b1)) / 2, 1),
                "sand": ring(dry.exterior.coords[:-1]),
                "shore": [ring(l.coords) for l in shore],
                "chairs": [[round(x, 1), round(y, 1), round(t, 2), k] for x, y, t, k in chairs],
            }
        )
        print(
            name or "-",
            out[-1]["x"],
            out[-1]["y"],
            round(dry.area),
            "m2, shore",
            round(sum(l.length for l in shore)),
            "m, nets",
            len(here),
            "chairs",
            [c[3] for c in chairs],
        )
    f = OUT / NAME
    w = f.with_suffix(".tmp")
    w.write_text(
        json.dumps(
            {
                "beaches": out,
                "nets": [[round(float(x), 1), round(float(y), 1), round(float(t), 2), k] for x, y, t, k in nets],
            },
            separators=(",", ":"),
            ensure_ascii=False,
        )
    )
    w.replace(f)
    print(len(out), "beaches", len(nets), "nets", f.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
