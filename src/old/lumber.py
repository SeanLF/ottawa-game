"""
Lays out the lumber of about 1893 round the Chaudiere Falls and writes lumber.json: piles of boards in rows with lanes and light rails between them, log booms with the logs they hold, and timber rafts.
The yards are drawn by hand after 'Lumber piling grounds, Ottawa' (Notman Studio, about 1875) and 'Hull, Quebec from Ottawa' (H. J. Woodside, 1896), both public domain, inside the open ground of limits.json. A pile stands only on level ground without water, streets, paths, trunks, mills or buildings that stayed.
Run it in the folder of the lane: python3 src/old/lumber.py <grow> <osm.json> <mills.json> [plan.png]
  osm.json: [id, tags, points in metres of the page] of the streets round the falls. mills.json: SAWMILLS of src/parts/sawmill.mjs.
"""

import base64, json, math, random, sys
from pathlib import Path
import numpy as np
from shapely import STRtree, wkt
from shapely.affinity import rotate, translate
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.prepared import prep

GROW, OSM, MILLS, PLAN = (sys.argv + [None])[1:5]
HERE = str(Path(__file__).resolve().parent) + "/"
random.seed(1893)
YARDS = [
    (
        "island",
        27,
        [[-1860, -250], [-1650, 50], [-1480, 95], [-1490, -20], [-1555, -110], [-1640, -150], [-1755, -185]],
    ),
    ("small island", 24, [[-1775, -240], [-1700, -160], [-1600, -118], [-1565, -170], [-1640, -215]]),
    (
        "Victoria Island",
        40,
        [
            [-1575, -200],
            [-1500, -60],
            [-1400, 70],
            [-1335, 112],
            [-1235, 20],
            [-1290, -60],
            [-1370, -200],
            [-1480, -225],
        ],
    ),
    ("Victoria Island, east", 33, [[-1345, 112], [-985, 255], [-1010, 130], [-1150, 0], [-1240, 12]]),
    (
        "LeBreton shore",
        22,
        [
            [-1845, -600],
            [-1810, -430],
            [-1650, -310],
            [-1570, -235],
            [-1420, -235],
            [-1330, -300],
            [-1400, -430],
            [-1560, -500],
            [-1720, -580],
        ],
    ),
    ("the Flats", 30, [[-1770, -1190], [-1600, -900], [-1800, -600], [-1700, -545], [-1420, -940], [-1700, -1200]]),
    ("Hull, west", 75, [[-2060, 455], [-1945, 200], [-1850, 200], [-1810, 300], [-1808, 480]]),
    ("Hull", 5, [[-1795, 485], [-1360, 540], [-1335, 260], [-1560, 235], [-1760, 250]]),
    ("Hull, landing", 22, [[-1345, 440], [-1240, 470], [-1130, 425], [-1130, 350], [-1300, 262]]),
    (
        "Hull, east shore",
        62,
        [
            [-1005, 600],
            [-890, 580],
            [-820, 650],
            [-760, 760],
            [-715, 880],
            [-760, 965],
            [-900, 1010],
            [-985, 960],
            [-1010, 800],
        ],
    ),
]
DEEP, WIDE, STEP, BACK, LANE, ALLEY = 4.9, 3.7, 4.35, 0.6, 4.5, 11
"""Metres: a pile is as deep as its boards are long (16 feet). Two rows stand back to back, then comes a lane. After so many piles a gap goes across."""
STREET = {
    "primary": 7,
    "secondary": 7,
    "tertiary": 7,
    "residential": 6,
    "unclassified": 6,
    "trunk": 8,
    "secondary_link": 6,
    "primary_link": 6,
    "tertiary_link": 6,
    "service": 3.5,
}
# Lines of floating logs, chained end to end, and the water they hold: how full it is.
BOOMS = [
    {"line": [[-2290, -520], [-2150, -455], [-2020, -400], [-1935, -335], [-1880, -262]], "full": None},
    {
        "ring": [
            [-1838, -445],
            [-1905, -430],
            [-1960, -360],
            [-1925, -300],
            [-1870, -262],
            [-1800, -262],
            [-1735, -285],
            [-1750, -340],
        ],
        "full": 0.62,
    },
    {"ring": [[-1960, 160], [-2050, 215], [-2140, 260], [-2105, 330], [-2010, 330], [-1950, 250]], "full": 0.55},
    {
        "ring": [[-1640, 175], [-1560, 150], [-1440, 165], [-1380, 205], [-1375, 252], [-1520, 238], [-1600, 200]],
        "full": 0.5,
    },
    {
        "ring": [
            [-880, 545],
            [-820, 520],
            [-735, 600],
            [-655, 730],
            [-640, 830],
            [-690, 850],
            [-745, 735],
            [-820, 625],
        ],
        "full": 0.58,
    },
]
RAFTS = [{"at": [-985, 340], "turn": 32}, {"at": [-560, 700], "turn": 58}]


def load():
    tiles, trees, kept = {}, [], []
    stock, years = (json.load(open(HERE + f)) for f in ("stock.json", "years.json"))
    stays, built = set(sum(stock["stays"].values(), [])), years["built"]
    for i in range(-18, -3):
        for j in range(-11, 10):
            try:
                b = json.load(open(f"{GROW}/cache/t33_{i}_{j}.json"))
            except FileNotFoundError:
                continue
            tiles[i, j] = np.frombuffer(base64.b64decode(b["ground"]), "<f4").reshape(65, 65)
            trees += [
                Point(float(t[0]), float(t[1]))
                for t in np.frombuffer(base64.b64decode(b["trees"]), "<f4").reshape(-1, 6)
            ]
            for v in np.frombuffer(base64.b64decode(b["walls"]), "<f4").reshape(-1, 8):
                own = b["own"][int(v[7])]
                if own in stays or built.get(str(own), 9999) <= stock["until"]:
                    kept.append(LineString([v[:2], v[2:4]]))
    return tiles, trees, kept


TILES, TREES, KEPT = load()


def ground(x, y):
    i, j = math.floor(x / 128), math.floor(y / 128)
    g = TILES.get((i, j))
    if g is None:
        return float("nan")
    u, v = (x - i * 128) / 2, (y - j * 128) / 2
    a, b = min(63, int(u)), min(63, int(v))
    f, h = u - a, v - b
    return float((g[b, a] * (1 - f) + g[b, a + 1] * f) * (1 - h) + (g[b + 1, a] * (1 - f) + g[b + 1, a + 1] * f) * h)


pieces = [(wkt.loads(p[0]).buffer(0), p[1]) for p in json.load(open(f"{GROW}/cache/water7.json"))["pieces"]]
near = box(-2350, -1300, -350, 1150)
pieces = [(g.intersection(near), z) for g, z in pieces if z and g.intersects(near)]
water = unary_union([g for g, _ in pieces])
streets, paths = [], []
for _, tags, points in json.load(open(OSM)):
    kind = tags.get("highway")
    if kind and len(points) > 1 and tags.get("tunnel") in (None, "no") and tags.get("bridge") in (None, "no"):
        (streets if kind in STREET else paths).append(LineString(points).buffer(STREET.get(kind, 2) + 1.2))
for road in json.load(open(HERE + "look.json"))["roads"]:
    streets.append(LineString(road["line"]).buffer(road["half"] + 1.5))
for tram in json.load(open(HERE + "tram.json"))["lines"]:
    streets.append(LineString(tram["line"]).buffer(5))
mills = json.load(open(MILLS))
works = [Polygon(r).buffer(4.5) for m in mills for r in m["walls"]]
for m in mills:
    if "slide" in m:
        c, s = math.cos(math.radians(m["turn"])), math.sin(math.radians(m["turn"]))
        e, d = m["slide"]["side"], m["wide"] / 2
        works.append(
            Polygon(
                [
                    (m["at"][0] + u * c - v * s, m["at"][1] + u * s + v * c)
                    for u, v in (
                        (-8, e * d),
                        (8, e * d),
                        (8, e * (d + m["slide"]["run"] + 6)),
                        (-8, e * (d + m["slide"]["run"] + 6)),
                    )
                ]
            )
        )
street, works, kept = unary_union(streets), unary_union(works), unary_union(KEPT).buffer(4)
closed = prep(unary_union([water.buffer(2.2), street, unary_union(paths), works, kept]))
barred = prep(unary_union([water.buffer(1), street, works, kept]))
trunks = STRtree(TREES)

yards, rails, blocks, cars = [], [], [], []
for name, turn, ring in YARDS:
    yard = Polygon(ring)
    open_ = prep(yard)
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    ox, oy = yard.centroid.x, yard.centroid.y
    place = lambda u, v: (ox + u * c - v * s, oy + u * s + v * c)
    reach = max(math.hypot(x - ox, y - oy) for x, y in ring)
    period = 2 * DEEP + BACK + LANE
    piles = []
    for p in range(-int(reach / period) - 1, int(reach / period) + 2):
        for row in range(2):
            v0 = p * period + row * (DEEP + BACK)
            run = []

            def end():
                if run:
                    a, b = run[0], run[-1]
                    blocks.append(
                        [
                            round(q, 1)
                            for spot in (
                                place(a, v0),
                                place(b + WIDE, v0),
                                place(b + WIDE, v0 + DEEP),
                                place(a, v0 + DEEP),
                            )
                            for q in spot
                        ]
                    )
                run.clear()

            for k in range(-int(reach / STEP) - 1, int(reach / STEP) + 2):
                u0 = k * STEP + (k // ALLEY) * 4.2
                foot = Polygon([place(u0, v0), place(u0 + WIDE, v0), place(u0 + WIDE, v0 + DEEP), place(u0, v0 + DEEP)])
                heights = [ground(*q) for q in foot.exterior.coords[:4]]
                if (
                    not open_.contains(foot)
                    or closed.intersects(foot)
                    or any(z != z for z in heights)
                    or max(heights) - min(heights) > 0.75
                    or any(foot.buffer(0.8).contains(TREES[t]) for t in trunks.query(foot.buffer(0.8)))
                ):
                    end()
                    continue
                if run and u0 - run[-1] > STEP + 0.1:
                    end()
                run.append(u0)
                part = math.sin(p * 2.7 + (k // ALLEY) * 1.9 + len(name))
                high = (
                    5.0 + 0.7 * part + random.uniform(-0.35, 0.35)
                    if random.random() > 0.07
                    else random.uniform(1.6, 3.2)
                )
                x, y = place(u0 + WIDE / 2, v0 + DEEP / 2)
                age = min(1, max(0, 0.55 + 0.4 * math.sin(p * 1.3 + (k // ALLEY) * 3.1) + random.uniform(-0.2, 0.2)))
                piles += [round(x, 1), round(y, 1), round(min(heights), 2), round(min(6, high), 2), round(age, 2), row]
            end()
        v = p * period + 2 * DEEP + BACK + LANE / 2
        line = []

        def lay():
            if len(line) >= 8:
                lane = LineString([q[:2] for q in line])
                beside = sum(
                    1
                    for n in range(0, len(piles), 6)
                    if lane.distance(Point(piles[n], piles[n + 1])) < DEEP / 2 + LANE / 2 + 0.6
                )
                if beside * STEP > lane.length * 0.5:
                    rails.append([q for spot in line for q in spot])
                    for n in range(6, len(line) - 6, 26):
                        q = line[n + random.randrange(-4, 5)]
                        cars.extend(
                            [
                                q[0],
                                q[1],
                                q[2],
                                round(turn + 180 * random.randrange(2), 1),
                                round(random.uniform(0, 1), 2),
                            ]
                        )
            line.clear()

        for k in range(-int(reach / 2) - 1, int(reach / 2) + 2):
            x, y = place(k * 2, v)
            z = ground(x, y)
            if (
                not open_.contains(Point(x, y))
                or barred.intersects(Point(x, y))
                or z != z
                or (line and abs(z - line[-1][2]) > 0.2)
            ):
                lay()
                continue
            line.append([round(x, 2), round(y, 2), round(z + 0.03, 2)])
        lay()
    print(name, len(piles) // 6)
    yards.append({"name": name, "turn": turn, "piles": piles})


def level(x, y):
    return next((z for g, z in pieces if g.contains(Point(x, y))), None)


chains, afloat = [], []
wet = prep(water.buffer(-1.5))
for boom in BOOMS:
    line = boom.get("line") or boom["ring"] + boom["ring"][:1]
    path, logs = LineString(line), []
    at = 0
    while at + 8.6 < path.length:
        a, b = path.interpolate(at), path.interpolate(at + 8.6)
        z = level((a.x + b.x) / 2, (a.y + b.y) / 2)
        if z and wet.contains(LineString([a, b])):
            logs += [round(a.x, 1), round(a.y, 1), round(b.x, 1), round(b.y, 1), z]
        at += 9.2
    chains.append(logs)
    held = []
    if boom["full"]:
        room = prep(Polygon(line).intersection(water).buffer(-1.2))
        x0, y0, x1, y1 = Polygon(line).bounds
        flow = math.degrees(math.atan2(line[2][1] - line[0][1], line[2][0] - line[0][0]))
        for x in np.arange(x0, x1, 7.6):
            for y in np.arange(y0, y1, 1.15):
                if random.random() > boom["full"] * (0.75 + 0.5 * math.sin(x * 0.07 + y * 0.05)):
                    continue
                q = (x + random.uniform(-2.5, 2.5), y + random.uniform(-0.3, 0.3))
                long, way = random.uniform(4.6, 7.4), 12 * math.sin(q[0] * 0.02 + q[1] * 0.031) + random.gauss(0, 7)
                dx, dy = math.cos(math.radians(way)) * long / 2, math.sin(math.radians(way)) * long / 2
                z = level(*q)
                if z and room.contains(LineString([(q[0] - dx, q[1] - dy), (q[0] + dx, q[1] + dy)])):
                    held += [
                        round(q[0], 1),
                        round(q[1], 1),
                        z,
                        round(way),
                        round(long, 1),
                        round(random.uniform(0.16, 0.30), 2),
                    ]
    afloat.append(held)
rafts = [{**r, "z": level(*r["at"])} for r in RAFTS]
print(
    "piles",
    sum(len(y["piles"]) // 6 for y in yards),
    "blocks",
    len(blocks),
    "rails m",
    sum((len(r) // 3 - 1) * 2 for r in rails),
    "cars",
    len(cars) // 5,
    "boom logs",
    [len(c) // 5 for c in chains],
    "loose",
    [len(a) // 6 for a in afloat],
    rafts,
)
json.dump(
    {"piles": yards, "blocks": blocks, "rails": rails, "cars": cars, "booms": chains, "logs": afloat, "rafts": rafts},
    open(HERE + "lumber.json", "w"),
    separators=(",", ":"),
)

if PLAN:
    from PIL import Image, ImageDraw

    k, (x0, y0, x1, y1) = 0.85, (-2320, -1230, -480, 1060)
    im = Image.new("RGB", (int((x1 - x0) * k), int((y1 - y0) * k)), (236, 232, 220))
    d = ImageDraw.Draw(im)
    q = lambda p: ((p[0] - x0) * k, (y1 - p[1]) * k)

    def fill(g, tone):
        for a in getattr(g, "geoms", [g]):
            if a.geom_type == "Polygon":
                d.polygon([q(c) for c in a.exterior.coords], fill=tone)
                for h in a.interiors:
                    d.polygon([q(c) for c in h.coords], fill=(236, 232, 220))

    fill(water, (150, 190, 225))
    fill(street, (190, 185, 175))
    for m in mills:
        for r in m["walls"]:
            d.polygon([q(p) for p in r], fill=(200, 40, 30))
    for b in blocks:
        d.polygon([q((b[n], b[n + 1])) for n in range(0, 8, 2)], fill=(150, 105, 50))
    for r in rails:
        d.line([q((r[n], r[n + 1])) for n in range(0, len(r), 3)], fill=(0, 0, 0))
    for c in chains:
        for n in range(0, len(c), 5):
            d.line([q(c[n : n + 2]), q(c[n + 2 : n + 4])], fill=(120, 0, 90), width=2)
    for a in afloat:
        for n in range(0, len(a), 6):
            d.point(q(a[n : n + 2]), fill=(90, 50, 10))
    for r in rafts:
        d.ellipse([q(r["at"])[0] - 6, q(r["at"])[1] - 6, q(r["at"])[0] + 6, q(r["at"])[1] + 6], fill=(255, 120, 0))
    im.save(PLAN)
