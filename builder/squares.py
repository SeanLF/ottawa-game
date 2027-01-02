"""The simple city of the whole region: streets, land, trees and houses as shapes, one small file per 4 km square. The page draws them into maps that travel with him."""

import functools
import gzip
import json
import math
import pathlib
import time

import numpy as np

from far import OUT, block, boxes, kind_of, morton, newest
from region import LAND as BOUNDS

SIDE = 4096
UNIT = 8
EDGE = SIDE // 2
REGION = pathlib.Path(__file__).resolve().parent / "cache/region"
ROAD, WALK, LOOSE, WATER = range(4)
WIDE = {
    "motorway": (ROAD, 3.7, 3.0, 0),
    "motorway_link": (ROAD, 4.2, 2.5, 0),
    "trunk": (ROAD, 3.6, 1.5, 0),
    "trunk_link": (ROAD, 4.2, 1.5, 0),
    "primary": (ROAD, 3.5, 1.0, 0),
    "primary_link": (ROAD, 4.2, 1.0, 0),
    "secondary": (ROAD, 3.5, 1.0, 0),
    "secondary_link": (ROAD, 4.2, 1.0, 0),
    "tertiary": (ROAD, 3.5, 1.5, 0),
    "tertiary_link": (ROAD, 4.2, 1.0, 0),
    "busway": (ROAD, 3.7, 0.5, 0),
    "residential": (ROAD, 0, 8.5, 1),
    "unclassified": (ROAD, 0, 7.6, 1),
    "living_street": (ROAD, 0, 6.5, 1),
    "raceway": (ROAD, 0, 9, 1),
    "service": (ROAD, 0, 5.5, 1),
    "pedestrian": (WALK, 0, 6, 1),
    "footway": (WALK, 0, 1.9, 2),
    "cycleway": (WALK, 0, 3, 1),
    "path": (LOOSE, 0, 1.8, 2),
    "steps": (WALK, 0, 2, 2),
    "track": (LOOSE, 0, 3, 1),
    "bridleway": (LOOSE, 0, 2, 2),
    "rail": (LOOSE, 0, 4, 0),
    "light_rail": (LOOSE, 0, 4, 0),
}
SERVICE = {"driveway": (3.4, 2), "parking_aisle": (6, 1), "drive-through": (3.5, 2), "alley": (4.5, 1)}
LANES = {"motorway": 2, "trunk": 2, "primary": 3, "secondary": 2, "tertiary": 2, "busway": 2}
SOFT = {"ground", "dirt", "unpaved", "gravel", "fine_gravel", "grass", "woodchips", "sand", "earth", "compacted", "mud"}
number = lambda v: (lambda s: float(s) if s.replace(".", "", 1).isdigit() else 0.0)(
    (v or "").split(";")[0].replace("m", "").strip()
)


def street(tags):
    """What a way looks like from above: channel, width, rank; nothing for what is not there to see."""
    k = tags.get("highway") or tags.get("railway")
    if (
        k not in WIDE
        or tags.get("tunnel") not in (None, "no")
        or tags.get("indoor") == "yes"
        or tags.get("area") == "yes"
        or number(tags.get("layer")) < 0
        or (tags.get("layer") or "").startswith("-")
    ):
        return None
    kind, lane, base, rank = WIDE[k]
    wide = base + lane * (number(tags.get("lanes")) or LANES.get(k, 1)) if lane else base
    if k == "service":
        wide, rank = SERVICE.get(tags.get("service"), (wide, 1))
    if k in ("path", "footway", "cycleway"):
        kind = LOOSE if tags.get("surface") in SOFT or k == "path" and tags.get("surface") is None else WALK
    return (
        kind,
        min(
            40,
            max(
                number(tags.get("width"))
                if k not in ("residential", "unclassified") or number(tags.get("width")) > 5
                else 0,
                0,
            )
            or wide,
        ),
        rank,
    )


WOOD, FIELD, ROUGH, WET, BARE, NONE, LAWN, YARD = (
    (255, 0, 0, 0),
    (0, 255, 0, 0),
    (0, 0, 235, 0),
    (0, 30, 150, 60),
    (0, 0, 0, 255),
    (0, 0, 0, 0),
    (51, 0, 0, 0),
    (20, 0, 0, 130),
)
COVER = {
    "urban": (0, NONE),
    "barren": (1, (0, 60, 60, 60)),
    "grass": (1, NONE),
    "shrub": (1, ROUGH),
    "crop": (1, FIELD),
    "wetland": (2, WET),
    "forest": (2, WOOD),
}
USE = {
    "residential": (3, NONE),
    "park": (3, LAWN),
    "golf_course": (3, (0, 0, 90, 0)),
    "cemetery": (3, LAWN),
    "recreation_ground": (3, LAWN),
    "commercial": (3, YARD),
    "retail": (3, YARD),
    "industrial": (3, YARD),
    "railway": (3, (0, 0, 30, 170)),
    "farmland": (4, FIELD),
    "farmyard": (5, (0, 60, 0, 110)),
    "meadow": (5, (0, 60, 150, 0)),
    "grass": (5, LAWN),
    "construction": (5, BARE),
    "brownfield": (5, (0, 0, 100, 130)),
    "quarry": (5, BARE),
    "landfill": (5, (0, 0, 100, 130)),
    "allotments": (5, (0, 120, 60, 30)),
    "flowerbed": (9, (0, 60, 120, 0)),
    "fairway": (8, LAWN),
    "green": (9, (64, 0, 0, 0)),
    "tee": (9, (64, 0, 0, 0)),
    "bunker": (9, BARE),
    "pitch": (9, LAWN),
    "playground": (9, (0, 0, 0, 200)),
    "school": (3, LAWN),
}
LAND = {
    "wood": (6, WOOD),
    "forest": (6, WOOD),
    "scrub": (6, ROUGH),
    "shrub": (6, ROUGH),
    "wetland": (7, WET),
    "grassland": (6, (0, 40, 170, 0)),
    "heath": (6, ROUGH),
    "grass": (7, NONE),
    "sand": (7, BARE),
    "beach": (7, BARE),
    "bare_rock": (7, (0, 0, 30, 200)),
    "rock": (7, (0, 0, 30, 200)),
    "scree": (7, BARE),
}


@functools.cache
def flat():
    from pyproj import Transformer

    from land import MX, MY

    to = Transformer.from_crs(4326, 2959, always_xy=True)
    return lambda lon, lat: np.stack(to.transform(lon, lat), -1) - [MX, MY]


def shapes(kind, *want):
    import pyarrow.parquet as pq
    import shapely

    t = pq.read_table(REGION / f"{kind}.parquet", columns=["geometry", *want])
    g = shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False))
    return t.drop_columns(["geometry"]).to_pylist(), shapely.transform(g, lambda c: flat()(c[:, 0], c[:, 1]))


def pieces(P):
    return np.concatenate([P[:-1], P[1:]], 1)


def lines():
    """Every stretch of street, path, rail and stream: x, y, x, y, width, channel, rank."""
    import pyarrow.parquet as pq
    import shapely

    t = pq.read_table(REGION / "way.parquet", columns=["lon", "lat", "tags"]).to_pylist()
    out = []
    roads = []
    for r in t:
        look = street(dict(r["tags"]))
        if not look:
            continue
        P = flat()(np.array(r["lon"]), np.array(r["lat"]))
        P = np.asarray(shapely.simplify(shapely.linestrings(P), 0.25).coords)
        q = pieces(P)
        out.append(np.c_[q, np.tile([look[1], look[0], look[2]], (len(q), 1))])
        k = dict(r["tags"])
        if (
            k.get("highway") in ("residential", "tertiary", "unclassified", "living_street", "secondary")
            or k.get("highway") == "service"
            and "service" not in k
        ):
            roads.append((shapely.linestrings(P), look[1]))
    aisles = shapely.union_all(
        shapely.buffer(
            [
                shapely.linestrings(flat()(np.array(r["lon"]), np.array(r["lat"])))
                for r in t
                if dict(r["tags"]).get("service") == "parking_aisle"
                and dict(r["tags"]).get("tunnel") in (None, "no")
                and not (dict(r["tags"]).get("layer") or "").startswith("-")
                and dict(r["tags"]).get("covered") != "yes"
                and dict(r["tags"]).get("indoor") != "yes"
            ],
            9,
            cap_style="square",
            quad_segs=2,
        )
    )
    lots = [
        p
        for p in shapely.get_parts(
            shapely.simplify(shapely.buffer(shapely.buffer(aisles, 5, quad_segs=2), -5, quad_segs=2), 0.6)
        )
        if p.area > 120
    ]
    drives = [
        shapely.linestrings(flat()(np.array(r["lon"]), np.array(r["lat"])))
        for r in t
        if dict(r["tags"]).get("service") == "driveway"
    ]
    R, G = shapes("water", "subtype", "class")
    for r, g in zip(R, G):
        wide = {"stream": 2.2, "ditch": 1.2, "drain": 1.2}.get(r["class"])
        if wide and g.geom_type == "LineString":
            q = pieces(np.asarray(shapely.simplify(g, 0.4).coords)[:, :2])
            out.append(np.c_[q, np.tile([wide, WATER, 1], (len(q), 1))])
    R, G = shapes("infrastructure", "subtype", "class")
    for r, g in zip(R, G):
        if (
            r["subtype"] == "airport"
            and r["class"] in ("runway", "taxiway", "taxilane")
            and g.geom_type == "LineString"
        ):
            q = pieces(np.asarray(g.coords)[:, :2])
            out.append(np.c_[q, np.tile([{"runway": 55, "taxiway": 23}.get(r["class"], 15), ROAD, 0], (len(q), 1))])
    return np.vstack(out), roads, drives, lots


def surfaces():
    """Areas in painter's order: rank, polygon, four weights; and the paved or wet areas with their channel."""
    import shapely

    land = []
    hard = []
    add = lambda to, r, g, *v: to.extend(
        (r, p, *v) for p in shapely.get_parts(g) if p.geom_type == "Polygon" and p.area > 6
    )
    for kind, table, key in (("land_cover", COVER, "subtype"), ("land_use", USE, "class"), ("land", LAND, "class")):
        R, G = shapes(kind, *({key, "cartography"} if kind == "land_cover" else {key}))
        for r, g in zip(R, G):
            if r[key] in table and (kind != "land_cover" or r["cartography"]["max_zoom"] == 15):
                add(land, table[r[key]][0], g, table[r[key]][1])
            if r[key] in ("pedestrian", "plaza"):
                add(hard, 0, g, WALK)
    R, G = shapes("infrastructure", "subtype", "class")
    for r, g in zip(R, G):
        if r["class"] in ("parking", "apron", "runway", "helipad", "taxiway"):
            add(hard, 0, g, ROAD)
    R, G = shapes("water", "subtype", "class")
    for r, g in zip(R, G):
        if r["subtype"] not in ("physical",) and r["class"] != "wastewater":
            add(hard, 1, g, WATER)
    return land, hard


@functools.cache
def above():
    """The lidar's top surface above the ground, in cells of 8 m."""
    import cv2

    S = np.load(REGION / "dsm8.npy")
    T = np.load(REGION / "dtm16.npy")
    return np.nan_to_num(S - cv2.resize(T, S.shape[::-1], interpolation=cv2.INTER_LINEAR))


def lidar(g, x, y):
    """How high a building stands: the cell in its middle, or the upper quarter of all cells inside a large one."""
    import shapely

    H = above()
    v = float(H[int((y - BOUNDS[1]) / 8), int((x - BOUNDS[0]) / 8)])
    x0, y0, x1, y1 = g.bounds
    if g.area < 400:
        return v
    a, c = int((x0 - BOUNDS[0]) // 8), int((y0 - BOUNDS[1]) // 8)
    w = H[c : int((y1 - BOUNDS[1]) // 8) + 1, a : int((x1 - BOUNDS[0]) // 8) + 1]
    X, Y = np.meshgrid(
        (np.arange(w.shape[1]) + a + 0.5) * 8 + BOUNDS[0], (np.arange(w.shape[0]) + c + 0.5) * 8 + BOUNDS[1]
    )
    q = w[shapely.contains_xy(g, X, Y)]
    return float(np.percentile(q, 70)) if len(q) > 3 else v


HALL, DECKS, GLAZED, MODEL = 10, 11, 12, 13
GLASS = 2


def link(w, s):
    return w > 25 and w > 7 * s and s < 6


def wall_of(c, area, h, own, k):
    """Halls and parking garages have walls of their own; every other building gets what the city's blocks would give it."""
    if c == "parking" and h > 5:
        return DECKS
    if c in ("hangar", "warehouse", "industrial") and area > 250 or c == "commercial" and area > 3000 and h < 14:
        return HALL
    return kind_of(own, k, h)


def homes():
    """Boxes with roofs: centre, long side, short side, turn, foot, top, whole, roof height, kind, number, own block."""
    import urllib.request
    from concurrent.futures import ProcessPoolExecutor

    import shapely

    from serve import CIVIC, HOMES

    kinds = {
        int(k): v
        for k, v in json.loads(urllib.request.urlopen("http://127.0.0.1:8318/kinds", timeout=60).read()).items()
    }
    marks = {int(o) for m in json.loads((OUT.parent / "index.json").read_text()) for o in m["own"]}
    rows = []
    files = [
        f
        for f in newest()
        if -23 <= int(pathlib.Path(f).stem.split("_")[1]) <= 24 and -24 <= int(pathlib.Path(f).stem.split("_")[2]) <= 24
    ]
    built = {tuple(map(int, pathlib.Path(f).stem.split("_")[1:])) for f in files}
    with ProcessPoolExecutor(3) as p:
        for r in p.map(block, files, chunksize=16):
            rows += [
                [x[5], x[6], x[7], x[8], x[9], x[11], x[12], x[13], 0, kind_of(x[0], kinds.get(x[0], 0), x[-1]), x[0]]
                for x in r
                if x[0] not in marks
            ]
    mine = len(rows)
    print(len(files), "blocks", mine, "boxes", flush=True)
    R, G = shapes(
        "building",
        "height",
        "num_floors",
        "class",
        "subtype",
        "is_underground",
        "roof_shape",
        "sources",
        "id",
        "has_parts",
    )
    M = shapely.get_coordinates(shapely.centroid(G))
    A = shapely.area(G)
    rect = shapely.oriented_envelope(G)
    seen = guess = 0
    import hashlib

    for r, g, m, a, o in zip(R, G, M.tolist(), A.tolist(), rect):
        if r["is_underground"] or a < 14 or (math.floor(m[0] / 128), math.floor(m[1] / 128)) in built:
            continue
        c = r["class"] or r["subtype"] or ""
        d = ((r["sources"] or [{}])[0].get("record_id") or "").split("@")[0]
        own = (
            int(d[1:])
            if d[:1] in "wr" and d[1:].isdigit()
            else -int.from_bytes(hashlib.blake2b(r["id"].encode(), digest_size=6).digest(), "big")
        )
        k = (
            1
            if c in HOMES or not c and a < 330 or c == "static_caravan" or c == "residential" and a < 330
            else 5
            if c in CIVIC
            else 6
            if c in ("apartments", "residential", "dormitory")
            else 0
        )
        h = r["height"] or (r["num_floors"] or 0) * 3.2
        top = lidar(g, *m)
        real = 2.4 < top < (14 if k == 1 else 120)
        seen += real
        if not h and real:
            h = top
        small = c in ("garage", "shed", "garages", "carport") or a < 46
        if not h:
            guess += 1
            h = (
                2.6
                if small
                else 3.2
                if c == "static_caravan"
                else (4.0 if c != "terrace" and abs(own) * 0.3719 % 1 < 0.4 else 6.2)
                if k == 1
                else 12.0
                if c in ("apartments", "dormitory")
                else 5.5
                if a < 220
                else 7.5
            )
        P = np.asarray(o.exterior.coords)[:4, :2] if o.geom_type == "Polygon" else None
        if P is None:
            continue
        e = P[1] - P[0], P[2] - P[1]
        l = np.hypot(*e[0]), np.hypot(*e[1])
        w, s = max(l), min(l)
        fill = a / max(w * s, 1)
        u = e[0] if l[0] >= l[1] else e[1]
        turn = math.atan2(u[1], u[0])
        pitched = (
            r["roof_shape"] in ("gabled", "hipped", "gambrel", "saltbox")
            or r["roof_shape"] is None
            and (
                k == 1
                or c in ("farm", "barn", "farm_auxiliary", "cabin", "chalet", "chapel", "church")
                or c in ("",)
                and a < 260
            )
            and h < 11.5
            and s < 17
            and a < 520
        )
        if not pitched and a >= 400 or pitched and fill < 0.55 and a > 150:
            for x, y, bw, bd, bt in boxes(
                [np.asarray(q.exterior.coords)[:, :2] for q in shapely.get_parts(g)[:1]]
                + [np.asarray(i.coords)[:, :2] for q in shapely.get_parts(g)[:1] for i in q.interiors],
                3 if pitched else 5,
            ):
                if bw < bd:
                    bw, bd, bt = bd, bw, bt + math.pi / 2
                up = min(3.4, bd * 0.3) if pitched and bd < 17 else 0
                rows.append([x, y, bw, bd, bt, 0, max(2.3, h - up * 0.6), h, up, wall_of(c, a, h, own, k), own])
            continue
        z = math.sqrt(max(min(fill, 1), 0.5))
        w, s = w * z, s * z
        eave = None
        if k == 1 and not small and a > 60 and c != "static_caravan":
            mean = top if real else h + 0.6
            eave = (3.1 if mean < 4.9 else 5.8 if mean < 8.2 else 8.6) + 0.35 * (abs(own) * 0.2137 % 1)
        if not c and link(w, s):
            pitched, eave = False, None
        if c == "terrace" and w > 1.25 * s and w < 17 and s < 9:
            w, s, turn = s, w, turn + math.pi / 2
        up = min(3.6, min(s, 14) * (0.22 + 0.16 * (abs(own) * 0.7548 % 1))) if pitched and not (small and a < 12) else 0
        hip = (
            pitched
            and w >= s * 1.02
            and (
                r["roof_shape"] == "hipped"
                or r["roof_shape"] is None
                and c != "terrace"
                and abs(own) * 0.5698 % 1 < 0.45
            )
        )
        rows.append(
            [
                m[0],
                m[1],
                w,
                s,
                turn,
                0,
                eave or max(2.2, h - up * 0.55),
                eave or h,
                -up if hip else up,
                GLASS if not c and link(w, s) else wall_of(c, a, h, own, k),
                own,
            ]
        )
    print(len(rows) - mine, "region boxes, height guessed for", guess, "from lidar for", seen, flush=True)
    return np.array(rows, float), mine


def driveways(H, first, roads, drives):
    """A paved strip from each home to its street, where none is mapped."""
    import shapely

    at = np.flatnonzero((H[first:, 9] == 1) & (np.minimum(H[first:, 2], H[first:, 3]) > 5.5)) + first
    C = shapely.points(H[at, :2])
    tree = shapely.STRtree([r[0] for r in roads])
    k, d = tree.query_nearest(C, max_distance=48, return_distance=True, all_matches=False)
    have = np.zeros(len(at), bool)
    have[shapely.STRtree(drives).query_nearest(C, max_distance=17, all_matches=False)[0]] = True
    out = []
    for a, r in zip(*k.tolist()):
        if have[a]:
            continue
        x, y, w, s, turn = H[at[a], :5]
        line, wide = roads[r]
        p = shapely.get_coordinates(shapely.line_interpolate_point(line, shapely.line_locate_point(line, C[a])))[0]
        v = p - [x, y]
        far = np.hypot(*v)
        if far < wide / 2 + 4:
            continue
        v = v / far
        n = np.array([-v[1], v[0]])
        c, q = math.cos(turn), math.sin(turn)
        reach = lambda u: abs(u @ [c, q]) * w / 2 + abs(u @ [-q, c]) * s / 2
        seed = abs(H[at[a], 10]) * 0.61803 % 1
        broad = 5.4 if reach(n) * 2 > 11 else 3.1
        shift = (reach(n) - broad / 2) * (1 if seed < 0.5 else -1) * (1 if reach(n) * 2 > 8 else 0.55)
        a0 = np.array([x, y]) + n * shift + v * (reach(v) - 0.6)
        a1 = np.array([x, y]) + n * shift + v * (far - wide / 2 + 0.5)
        out.append([*a0, *a1, broad, ROAD, 2])
    return np.array(out)


def gardens(H, first):
    """One or two trees behind most homes, where no tree is mapped."""
    at = np.flatnonzero((H[first:, 9] == 1) & (H[first:, 2] > 6.5)) + first
    s = np.abs(H[at, 10]) * 0.61803 % 1
    q = np.abs(H[at, 10]) * 0.31271 % 1
    a = H[at, 4] + np.where(s < 0.5, 0.5, -0.5) * math.pi + (q - 0.5) * 1.6
    far = H[at, 3] / 2 + 4 + 5 * q
    keep = (np.abs(H[at, 10]) * 0.9137 % 1) < 0.62
    return np.c_[H[at, 0] + np.cos(a) * far, H[at, 1] + np.sin(a) * far, 5 + 7 * s][keep]


RIM = 3


def rimmed(rank, area, kind):
    """An area becomes its core and a line as wide as the rim around it, so that the distance to its edge runs evenly from outside to inside; what is too narrow for a core stays as it is."""
    import shapely

    area = shapely.make_valid(shapely.simplify(area, 0.4))
    core = shapely.buffer(area, -RIM, join_style="mitre")
    thin = shapely.difference(area, shapely.buffer(core, RIM + 0.3, join_style="mitre")) if not core.is_empty else area
    only = lambda g, least: [p for p in shapely.get_parts(g) if p.geom_type == "Polygon" and p.area > least]
    return [(rank, p, kind, RIM) for p in only(core, 1)] + [(rank, p, kind, 0) for p in only(thin, 8)]


CELL, TABLE, LARGE, KEEP = 512, 512, 6, (-6, -6, 6, 5)


def sizes(h):
    return np.maximum(np.maximum(h[:, 2], h[:, 3]) * 0.35, h[:, 6] - h[:, 5])


def table(h, o, side):
    """Houses as rows for the chip, by cell of 512 m and in it the largest first; the rows end full, so that the page can hand them on as they are."""
    n = side // CELL
    c = np.clip((h[:, :2] - o - EDGE) // CELL, 0, n - 1).astype(int)
    cell = c[:, 1] * n + c[:, 0]
    order = np.lexsort((-sizes(h), cell))
    h = h[order]
    seed = (np.abs(h[:, 10] * 0.61803) % 1 * 97).astype("<f4").view("<u2").reshape(-1, 2)
    corner = int(o[0] // EDGE + 64) | int(o[1] // EDGE + 64) << 8
    rows = np.c_[
        np.round((h[:, :2] - o) * UNIT),
        np.round(h[:, 2:4] * 100),
        np.round(h[:, 5:8] * 50),
        np.round(np.abs(h[:, 8]) * 50) + np.where(h[:, 8] < 0, 32768, 0),
        (np.round(h[:, 4] / math.pi * 256).astype(int) & 255) + h[:, 9].astype(int) * 256,
        np.full(len(h), corner),
        seed,
    ]
    full = np.zeros((-(-len(h) // TABLE) * TABLE, 12), "<u2")
    full[: len(h)] = np.clip(rows, 0, 65535)
    return full, np.bincount(cell, minlength=n * n).astype("<u2")


def pieces_of():
    """Two kinds: `wide`, 4 km with land, water, main roads and large houses, for the view; `near`, 2 km with all the rest, for where he is."""
    import cv2
    import shapely

    t = time.time()
    say = lambda *a: print(*a, round(time.time() - t, 1), "s", flush=True)
    L, roads, drives, lots = lines()
    say(len(L), "stretches", len(lots), "lots from their aisles")
    land, hard = surfaces()
    hard += [(0, p, ROAD) for p in lots]
    say(len(land), "areas", len(hard), "paved or wet")
    H, first = homes()
    say(len(H), "houses")
    at = H[first:][(H[first:, 9] == 1) & (H[first:, 2] > 5.5)]
    land += [
        (3.5, p, LAWN)
        for g in [
            shapely.union_all(
                shapely.buffer(shapely.points(at[k : k + 3000, :2]), at[k : k + 3000, 2] * 0.5 + 15, quad_segs=2)
            )
            for k in range(0, len(at), 3000)
        ]
        for p in shapely.get_parts(shapely.simplify(g, 1.5))
    ]
    D = driveways(H, first, roads, drives)
    L = np.vstack([L, D])
    say(len(D), "driveways added")
    R, G = shapes("land", "class")
    T = np.array(
        [
            (*g.coords[0][:2], 9 + 6 * (abs(g.x * 7.1 + g.y * 3.3) % 1))
            for r, g in zip(R, G)
            if r["class"] == "tree" and g.geom_type == "Point"
        ]
    )
    T = np.vstack([T, gardens(H, first)])
    say(len(T), "trees")
    big = sizes(H) > LARGE
    Z = np.load(REGION / "dtm16.npy", mmap_mode="r")
    Z = np.where(np.isfinite(Z), Z, np.nanmedian(Z))
    BP = shapes("building", "class")[1]
    BT = shapely.STRtree(BP)
    LP = [x[1] for x in land]
    LT = shapely.STRtree(LP)
    whole = hard
    WP = [x[1] for x in whole]
    WT = shapely.STRtree(WP)
    hard = [r for x in hard for r in rimmed(*x)]
    HP = [x[1] for x in hard]
    HT = shapely.STRtree(HP)
    mid = (L[:, :2] + L[:, 2:4]) / 2
    index = {"wide": [], "near": []}
    total = {"wide": 0, "near": 0}
    start = 0

    def cut(P, box, simple, least):
        return [
            q
            for q in shapely.get_parts(shapely.intersection(shapely.make_valid(shapely.simplify(P, simple)), box))
            if q.geom_type == "Polygon" and q.area > least
        ]

    def triangles(g):
        try:
            c = shapely.get_coordinates(shapely.get_parts(shapely.constrained_delaunay_triangles(g))).reshape(-1, 4, 2)[
                :, :3
            ]
        except shapely.GEOSException:
            c = shapely.get_coordinates(
                shapely.get_parts(shapely.constrained_delaunay_triangles(shapely.make_valid(g)))
            ).reshape(-1, 4, 2)[:, :3]
        return c.reshape(-1, 2)

    def crowns(a, b, side, box, s):
        shut = np.zeros((side // 2, side // 2), "u1")
        at2 = lambda c: np.round((np.asarray(c)[:, :2] - [a * side, b * side]) / 2 * 16 - 8).astype(np.int32)
        for k in BT.query(box).tolist():
            [
                cv2.fillPoly(shut, [at2(p.exterior.coords)], 255, cv2.LINE_8, 4)
                for p in shapely.get_parts(BP[k])
                if p.geom_type == "Polygon"
            ]
        for x0, y0, x1, y1, wide, kind, r in s[(s[:, 6] < 1) | (s[:, 5] == WATER)].tolist():
            cv2.line(
                shut,
                *(tuple(map(int, q)) for q in at2([(x0, y0), (x1, y1)])),
                255,
                max(2, round(wide * 0.8)),
                cv2.LINE_8,
                4,
            )
        n = side // 8
        v0, u0 = (b * side - BOUNDS[1]) // 8, (a * side - BOUNDS[0]) // 8
        T8 = above()[v0 : v0 + n, u0 : u0 + n]
        full = cv2.resize(cv2.dilate(shut, np.ones((3, 3), "u1")), (n, n), interpolation=cv2.INTER_AREA)
        return np.where((T8 > 2.4) & (T8 < 34) & (full < 90), np.clip(T8 * 1.15, 4, 25.5) * 10, 0).astype("u1")

    for name, side in (("wide", SIDE), ("near", SIDE // 2)):
        near = name == "near"
        m = SIDE // side
        where = lambda P, a, b: (
            (P[:, 0] >= a * side) & (P[:, 0] < (a + 1) * side) & (P[:, 1] >= b * side) & (P[:, 1] < (b + 1) * side)
        )
        for b in range(KEEP[1] * m, KEEP[3] * m):
            for a in range(KEEP[0] * m, KEEP[2] * m):
                box = shapely.box(a * side, b * side, (a + 1) * side, (b + 1) * side)
                o = np.array([a * side - EDGE, b * side - EDGE])
                q = lambda v: np.clip(np.round((v - o) * UNIT), 0, 65535).astype("<u2")
                here = L[where(mid, a, b)]
                s = here if near else here[here[:, 6] < 1]
                paint, tone, wet, way, edge = [], [], [], [], []
                for k in sorted(LT.query(box, "intersects").tolist(), key=lambda k: (land[k][0], -LP[k].area)):
                    for g in cut(LP[k], box, *((1.5, 4) if near else (12, 6000))):
                        v = triangles(g)
                        paint.append(v)
                        tone.append(np.tile(land[k][2], (len(v), 1)))
                tree_of, shapes_of, kinds = (HT, HP, hard) if near else (WT, WP, whole)
                for k in tree_of.query(box, "intersects").tolist():
                    for g in cut(shapes_of[k], box, *((0, 4) if near else (5, 4000))):
                        v = triangles(g)
                        wet.append(v)
                        way.append(np.full(len(v), kinds[k][2]))
                    rim = shapely.intersection(shapely.boundary(HP[k]), box) if near else None
                    for r in (
                        shapely.get_parts(shapely.line_merge(rim) if rim.geom_type == "MultiLineString" else rim)
                        if near
                        else []
                    ):
                        if r.geom_type == "LineString":
                            e = pieces(np.asarray(r.coords)[:, :2])
                            edge.append(np.c_[e, np.tile([2 * hard[k][3], hard[k][2], 1], (len(e), 1))])
                s = np.vstack([s, *edge]) if edge else s
                s = s[
                    np.lexsort(
                        (
                            morton(
                                np.clip((s[:, 0] - o[0]) / 8, 0, 1023).astype(int),
                                np.clip((s[:, 1] - o[1]) / 8, 0, 1023).astype(int),
                            ),
                            s[:, 6],
                        )
                    )
                ]
                h = H[where(H, a, b) & (big != near)]
                rows, cells = table(h, o, side)
                tr = T[where(T, a, b)] if near else T[:0]
                if min(a // m, b // m) >= -3 and max(a // m, b // m) < 3:
                    green = np.zeros((0, 0), "u1")
                else:
                    green = crowns(a, b, side, box, here)
                    tr = tr[:0]
                    green = green if near else cv2.resize(green, (128, 128), interpolation=cv2.INTER_AREA)
                v0, u0 = (b * side - BOUNDS[1]) // 16, (a * side - BOUNDS[0]) // 16
                high = (
                    np.clip(np.round((Z[v0 : v0 + 128, u0 : u0 + 128] - 20) * 50), 0, 32767).astype(np.int64)
                    if near
                    else np.zeros((0, 1), int)
                )
                pv = np.vstack(paint) if paint else np.zeros((0, 2))
                pt = np.vstack(tone).astype("u1") if tone else np.zeros((0, 4), "u1")
                wv = np.vstack(wet) if wet else np.zeros((0, 2))
                wk = np.concatenate(way) if way else np.zeros(0)
                raw = (
                    cells.tobytes()
                    + np.c_[q(s[:, :2]), q(s[:, 2:4]), np.round(s[:, 4] * 20), s[:, 5]].astype("<u2").tobytes()
                    + q(pv).tobytes()
                    + np.c_[q(wv), wk, wk * 0].astype("<u2").tobytes()
                    + rows.tobytes()
                    + np.c_[q(tr[:, :2]), np.round(tr[:, 2] * 10), tr[:, 2] * 0].astype("<u2").tobytes()
                    + np.diff(high, axis=1, prepend=0).astype("<i2").tobytes()
                    + pt.tobytes()
                    + green.tobytes()
                )
                f = OUT / f"{name}_{a}_{b}.bin"
                f.write_bytes(gzip.compress(raw, 9, mtime=0))
                total[name] += f.stat().st_size
                index[name].append(
                    [
                        a,
                        b,
                        len(s),
                        int((s[:, 6] < 2).sum()),
                        len(pv),
                        len(wv),
                        len(h),
                        len(tr),
                        green.size,
                        start,
                        int(h[:, 6].max() + 4) if len(h) else 0,
                    ]
                )
                start += len(rows) // TABLE
            say(name, "row", b, len(index[name]), "pieces", round(total[name] / 1e6, 1), "MB", start, "rows of houses")
    (OUT / "pieces.json").write_text(json.dumps({**index, "rows": start}, separators=(",", ":")))
    for name in index:
        print(
            name,
            "largest",
            sorted((round((OUT / f"{name}_{r[0]}_{r[1]}.bin").stat().st_size / 1e3), r[0], r[1]) for r in index[name])[
                -4:
            ],
        )


if __name__ == "__main__":
    pieces_of()
