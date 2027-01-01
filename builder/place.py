import collections
import functools
import json
import math
import sys
import time
import zlib

import bridges
import numpy as np
import shapely
import walks
from land import HERE, local, rings, world

import drawn

MORE = {
    "highway": ("stop", "give_way", "speed_display"),
    "amenity": ("grit_bin",),
    "power": ("pole",),
    "man_made": ("mast",),
    "barrier": ("lift_gate", "gate", "block"),
}
FREE = 1.8
NEAR_WATER = 26
STEEP = 0.16
DRY = 0.6


def seed(*what):
    return zlib.crc32(repr(what).encode()) % 9973


def fits(tags, find):
    return all(
        (k[1:] not in tags or tags[k[1:]] not in v)
        if k[0] == "!"
        else (tags.get(k, "") in v if isinstance(v, list) else k in tags if v == "*" else tags.get(k) == v)
        for k, v in find.items()
    )


RACKS = (
    ("Ring and Post", "bollard"),
    ("Hanger", "rack"),
    ("Bike Corral", "rack"),
    ("Single", "stands"),
    ("U-Rack", "stands"),
    ("Artistic", "stands"),
)


def city():
    C = {
        **json.loads((HERE / "cache/city_things.json").read_text()),
        "hydrant": json.loads((HERE / "cache/city_covers.json").read_text())["hydrant"],
    }
    for q in C["bench"]:
        if q["tags"].get("BENCH_TYPE") in ("Bench", "Commemorative Bench", "Older Adult Plan Bench"):
            yield "bench", q, {"amenity": "bench"}, 4
    for q in C["rack"]:
        kind = next((v for k, v in RACKS if q["tags"].get("TYPE", "").startswith(k)), None)
        if kind:
            yield (
                "rack",
                q,
                {
                    "amenity": "bicycle_parking",
                    "bicycle_parking": kind,
                    "capacity": str(q["tags"].get("RACK_CAPACITY") or 2),
                },
                4,
            )
    for q in C["machine"]:
        if q["tags"].get("STATUS") == "a":
            yield "machine", q, {"amenity": "vending_machine", "vending": "parking_tickets"}, 6
    for q in C["hydrant"]:
        if q["tags"].get("LIFE_CYCLE_STATUS") == "IN_SERVICE":
            yield "hydrant", q, {"emergency": "fire_hydrant"}, 6
    for q in C["repair"]:
        yield "repair", q, {"amenity": "bicycle_repair_station"}, 12


def added(out):
    have = collections.defaultdict(Near)
    first = lambda t: next((v for k in ("emergency", "amenity") if (v := t.get(k))), None)
    for _, t, s in out:
        if first(t):
            have[first(t)].add(s.centroid.coords[0])
    return [
        (f"c{name}{q['tags']['OBJECTID']}", t, shapely.Point(q["at"]))
        for name, q, t, r in city()
        if not have[first(t)].within(*q["at"], r)
    ]


@functools.lru_cache(1)
def known():
    out = []
    for e in json.loads((HERE / "cache/osm_furniture.json").read_text())["elements"]:
        t = e.get("tags") or {}
        if e["type"] == "node":
            at = [(e["lon"], e["lat"])]
        elif e.get("geometry"):
            at = [(p["lon"], p["lat"]) for p in e["geometry"] if p]
        else:
            continue
        q = np.array(local(at))
        shape = (
            shapely.Point(q[0])
            if len(q) == 1
            else shapely.Polygon(q)
            if len(q) > 3 and (q[0] == q[-1]).all()
            else shapely.LineString(q)
        )
        out.append((e["type"][0] + str(e["id"]), t, shape))
    have = {i for i, _, _ in out}
    out += [
        (i, t, shapely.Point(p[0]) if len(p) == 1 else shapely.LineString(p))
        for i, t, p in json.loads((HERE / "cache/osm_all.json").read_text())
        if i not in have and any(t.get(k) in v for k, v in MORE.items())
    ]
    return out + added(out)


def walked():
    f = HERE / f"cache/walked_{drawn.VERSION}.json"
    if not f.exists():
        f.write_bytes(walks.walks()[0])
    return json.loads(f.read_text())


@functools.lru_cache(1)
def lines():
    rows = walked()
    foot = [shapely.LineString(np.reshape(w[4:], (-1, 2))) for w in rows if w[0] < 3]
    P, T, L, Lt, W, Wt = world()
    road = [
        l
        for l, t in L
        if t["highway"] not in ("footway", "path", "cycleway", "steps", "pedestrian", "corridor", "elevator")
    ]
    return foot, shapely.STRtree(foot), road, shapely.STRtree(road)


class Taken:
    def __init__(self):
        self.cells = collections.defaultdict(list)
        self.far = collections.defaultdict(list)

    def add(self, x, y, r, city, name=""):
        self.cells[int(x // 4), int(y // 4)].append((x, y, r, city, name))
        self.far[name, int(x // 50), int(y // 50)].append((x, y, city))

    def near(self, x, y, reach, city):
        n = int(reach // 4) + 1
        a, b = int(x // 4), int(y // 4)
        return [
            q[:3]
            for u in range(a - n, a + n + 1)
            for v in range(b - n, b + n + 1)
            for q in self.cells.get((u, v), ())
            if not city or not q[3] or q[3] == city
        ]

    def any(self, x, y, reach, names, city):
        n = int(reach // 50) + 1
        a, b = int(x // 50), int(y // 50)
        return any(
            (not city or not q[2] or q[2] == city) and math.hypot(q[0] - x, q[1] - y) < reach
            for m in names
            for u in range(a - n, a + n + 1)
            for v in range(b - n, b + n + 1)
            for q in self.far.get((m, u, v), ())
        )


def outline(kind, big=1.0):
    most = big * max(1.0, kind.get("size", [1, 1])[1])
    return [[a * big, b * big, r * big] for a, b, r in kind.get("foot", [[0, 0, kind["room"]]])] + [
        [a * s, b * s, r * s] for s in sorted({big, most}) for a, b, r in kind["solid"]
    ]


def feet(kind, face, big=1.0):
    ox, oy = math.cos(face), math.sin(face)
    return [(ox * a - oy * b, oy * a + ox * b, r) for a, b, r in outline(kind, big)]


def room(pts, kind, taken, x, y, reach, face=0.0, big=1.0):
    ok = np.ones(len(pts), bool)
    for dx, dy, r in feet(kind, face, big):
        ok[ok] &= clear(pts[ok] + [dx, dy], kind, r, taken, x + dx, y + dy, reach)
        if not ok.any():
            break
    return ok


def clear(pts, kind, r, taken, x, y, reach):
    foot, Ft, road, Rt = lines()
    P, T, *_ = world()
    c = kind.get("clear", {})
    city = kind["city"]
    f, ok = drawn.sample(pts, ("road", "way", "wet"))
    at = shapely.points(pts)
    here = shapely.Point(x, y)
    far = reach + 9
    dr = -f["road"]
    houses = [P[k][1] for k in T.query(here, predicate="dwithin", distance=far)]
    db = shapely.distance(shapely.union_all(houses), at) if houses else np.full(len(pts), 99.0)
    near = [foot[k] for k in Ft.query(here, predicate="dwithin", distance=far)]
    dw = shapely.distance(shapely.union_all(near), at) if near else np.full(len(pts), 99.0)
    dy = -f["way"]
    ok &= (db >= c.get("wall", 0.3) + r) & (dw >= c.get("walk", 0.5) + r) & (f["wet"] < -DRY - r)
    if city < 2:
        ok &= (dr >= c.get("road", 0.4) + r) & ((np.maximum(db, dr) - r >= FREE) | (dr >= drawn.SEES))
    if city != 1:
        ok &= dy >= c.get("way", 0.25) + r
    for l, w in zip(*drawn.lanes(x, y, far)):
        ok &= shapely.distance(l, at) >= w + 0.3 + r
    for a, b, q, tree in drawn.stems(x, y, far, city):
        ok &= np.hypot(pts[:, 0] - a, pts[:, 1] - b) >= r + q + (kind.get("trunk", 0) if tree else 0)
    for a, b, q in taken.near(x, y, far, city):
        ok &= np.hypot(pts[:, 0] - a, pts[:, 1] - b) >= r + q + 0.15
    return ok


def settle(x, y, kind, taken, face=0.0, step=0.4, big=1.0):
    reach = kind.get("reach", 3)
    if not reach:
        return x, y
    if room(np.array([[x, y]]), kind, taken, x, y, 1.0, face, big)[0]:
        return x, y
    g = np.arange(-reach, reach + step / 2, step)
    pts = np.stack(np.meshgrid(g, g), -1).reshape(-1, 2)
    far = np.hypot(*pts.T)
    pts = pts[far <= reach] + [x, y]
    ok = room(pts, kind, taken, x, y, reach, face, big)
    if not ok.any():
        return None
    cost = np.hypot(pts[:, 0] - x, pts[:, 1] - y)
    cost[~ok] = 1e9
    if kind.get("kerb"):
        back = drawn.sample(np.r_[[[x, y]], pts], ("road",))[0]["road"]
        cost[abs(back[1:] - min(back[0], -kind["clear"]["road"])) > 1.5] = 1e9
        while cost.min() < 1e9 and across(x, y, *pts[int(cost.argmin())]):
            cost[int(cost.argmin())] = 1e9
        if cost.min() >= 1e9:
            return None
    k = int(cost.argmin())
    return float(pts[k, 0]), float(pts[k, 1])


def toward(shape, x, y):
    q = shapely.shortest_line(shapely.Point(x, y), shape)
    a, b = q.coords
    return math.atan2(b[1] - y, b[0] - x) if q.length > 0.05 else None


def nearest(x, y, which):
    foot, Ft, road, Rt = lines()
    best = None
    for name, all_, tree in (("walk", foot, Ft), ("road", road, Rt)):
        if which in (name, "any"):
            k = tree.nearest(shapely.Point(x, y))
            d = all_[k].distance(shapely.Point(x, y))
            best = min(best or (1e9, None), (d, all_[k]), key=lambda q: q[0])
    return best


CARDINAL = {n: k * 22.5 for k, n in enumerate("N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW".split())}


def facing(kind, tags, x, y, sd):
    d = tags.get("direction", "")
    d = CARDINAL.get(d) if d in CARDINAL else float(d) if d.replace(".", "", 1).isdigit() else None
    if d is not None:
        return math.radians(90 - d)
    how = kind["face"]
    if how == "any":
        return sd / 9973 * 2 * math.pi
    if how == "view":
        P, T, L, Lt, W, Wt = world()
        k = Wt.query(shapely.Point(x, y), predicate="dwithin", distance=NEAR_WATER)
        if len(k):
            return toward(min((W[q] for q in k), key=lambda s: s.distance(shapely.Point(x, y))), x, y) or 0.0
        far, l = nearest(x, y, "any")
    else:
        far, l = nearest(x, y, "walk" if how == "walk" else "road")
    a = toward(l, x, y)
    if a is None or how == "along":
        s = l.project(shapely.Point(x, y))
        p, q = np.array(l.interpolate(max(0, s - 1)).coords[0]), np.array(l.interpolate(min(l.length, s + 1)).coords[0])
        t = math.atan2(*(q - p)[::-1])
        if how != "along" or a is None:
            return t + math.pi / 2
        return a
    return a + math.pi if how == "away" else a


def spread(kind, tags, x, y, sd):
    m = kind.get("many")
    if not m:
        return [(x, y)]
    try:
        n = int(tags.get(m["by"], ""))
    except ValueError:
        n = m["each"] * (1 + sd % 3)
    n = max(1, min(m["most"], math.ceil(n / m["each"])))
    a = facing(kind, {}, x, y, sd) + math.pi / 2
    return [
        (x + math.cos(a) * (k - (n - 1) / 2) * m["gap"], y + math.sin(a) * (k - (n - 1) / 2) * m["gap"])
        for k in range(n)
    ]


def put(kind, x, y, face, sd, taken, rows, z=None, size=1.0, words=()):
    rows.append(
        [
            kind["name"],
            round(x, 2),
            round(y, 2),
            round(math.remainder(face, 2 * math.pi), 3),
            sd,
            None if z is None else round(z, 2),
            round(size, 2),
            list(words),
        ]
    )
    for dx, dy, r in feet(kind, face, size):
        taken.add(x + dx, y + dy, r, kind["city"], kind["name"])


def size(kind, tags, shape):
    f = kind.get("fit")
    if not f:
        return 1.0
    if f["by"] == "area":
        v = math.sqrt(shape.area / math.pi) if shape.area else f["of"]
    else:
        try:
            v = float(tags.get(f["by"], "").split()[0])
        except (ValueError, IndexError):
            v = f["of"]
    return min(f["most"], max(f["least"], v / f["of"]))


@functools.lru_cache(1)
def marks():
    return [(m["mx"], m["my"], m["r"] + 2) for m in json.loads((HERE / "page/models/index.json").read_text())]


def inside(kind, shape, sd):
    m = kind["inside"]
    rng = np.random.default_rng(sd)
    if shape.geom_type != "Polygon":
        shape = shape.centroid.buffer(9)
    n = min(m["most"], int(shape.area / m["area"] + rng.random())) if rng.random() < m["share"] else 0
    a, b, c, d = shape.bounds
    core = shape.buffer(-1.2)
    out = []
    for _ in range(60):
        if len(out) == n or core.is_empty:
            break
        q = (rng.uniform(a, c), rng.uniform(b, d))
        if core.contains(shapely.Point(q)):
            out.append(q)
    return out


def across(x, y, a, b, n=7):
    t = np.linspace(0, 1, n)[:, None]
    f, ok = drawn.sample(np.array([x, y]) * (1 - t) + np.array([a, b]) * t, ("road",))
    return bool((f["road"] > 0).any())


class Near:
    def __init__(self):
        self.cells = collections.defaultdict(list)

    def add(self, q):
        self.cells[int(q[0] // 40), int(q[1] // 40)].append((float(q[0]), float(q[1])))

    def within(self, x, y, r):
        a, b = int(x // 40), int(y // 40)
        return [
            q
            for u in (a - 1, a, a + 1)
            for v in (b - 1, b, b + 1)
            for q in self.cells.get((u, v), ())
            if math.hypot(q[0] - x, q[1] - y) < r
        ]

    def lamp(self, kind, x, y):
        return any(not across(x, y, *q) for q in self.within(x, y, kind["alone"]))


def strip(x, y, reach, r, step=0.4):
    B, G, T = bridges.cover()
    g = np.arange(-reach, reach + step / 2, step)
    pts = np.stack(np.meshgrid(g, g), -1).reshape(-1, 2)
    pts = pts[np.hypot(*pts.T) <= reach] + [x, y]
    at = shapely.points(pts)
    best = None
    for k in T.query(shapely.Point(x, y), predicate="intersects"):
        rim = np.where(shapely.contains(G[k], at), shapely.distance(G[k].boundary, at), -1)
        ok = (rim >= 0.3 + r) & (rim <= 2.1 - r)
        cost = np.hypot(pts[:, 0] - x, pts[:, 1] - y)
        cost[~ok] = 1e9
        j = int(cost.argmin())
        if ok.any() and (best is None or cost[j] < best[0]):
            best = (cost[j], float(pts[j, 0]), float(pts[j, 1]))
    return best and best[1:]


def mapped(kinds, taken, rows, only=None):
    lost = collections.Counter()
    seen = collections.Counter()
    high = collections.Counter()
    far = Near()
    for kind in kinds:
        finds = kind.get("find", ())
        for id_, tags, shape in known() if finds else ():
            if not tags or not any(fits(tags, f) for f in finds):
                continue
            c = shape.centroid
            x0, y0 = c.x, c.y
            seen[kind["name"]] += 1
            if only is not None and not only.contains(c):
                continue
            sd = seed(id_, kind["name"])
            big = size(kind, tags, shape)
            words = [tags[k] for k in kind.get("words", ()) if tags.get(k)][:1]
            if sd / 9973 >= kind.get("share", 1) or any(math.hypot(x0 - a, y0 - b) < r for a, b, r in marks()):
                continue
            for n, (x, y) in enumerate(inside(kind, shape, sd) if "inside" in kind else spread(kind, tags, x0, y0, sd)):
                up = bridges.top(x, y)
                lamp = kind.get("family")
                if up is not None and lamp:
                    q = strip(x, y, 4.0, 0.2)
                    if q is None or far.lamp(kind, *q):
                        lost[kind["name"]] += 1
                        continue
                    put(kind, *q, facing(kind, tags, *q, sd), sd, taken, rows, bridges.top(*q)[0] + 0.06, big, words)
                    far.add(q)
                    high[kind["name"]] += 1
                    continue
                if up is not None and not up[1]:
                    put(
                        kind,
                        x,
                        y,
                        facing(kind, tags, x, y, sd),
                        (sd + n * 17) % 9973,
                        taken,
                        rows,
                        up[0] + 0.06,
                        big,
                        words,
                    )
                    high[kind["name"]] += 1
                    continue
                at = settle(x, y, kind, taken, facing(kind, tags, x, y, sd), big=max(1.0, big))
                if at is None:
                    lost[kind["name"]] += 1
                    continue
                if kind.get("flat") and drawn.slope(*at) > STEEP:
                    lost[kind["name"]] += 1
                    continue
                if lamp and far.lamp(kind, *at):
                    lost[kind["name"]] += 1
                    continue
                if lamp:
                    far.add(at)
                face = facing(kind, tags, *at, sd)
                face = (
                    face
                    if room(np.array([at]), kind, taken, *at, 1.0, face, max(1.0, big))[0]
                    else facing(kind, tags, x, y, sd)
                )
                put(kind, *at, face, (sd + n * 17) % 9973, taken, rows, None, big, words)
    return seen, lost, high


def kinds():
    feet = json.loads((HERE / "feet-1.json").read_text())
    return [{**k, "solid": feet[k["name"]]} for k in json.loads((HERE / "kinds.json").read_text())]


def doors():
    return [
        s.coords[0] for i, t, s in known() if t.get("entrance") not in (None, "no", "garage") and s.geom_type == "Point"
    ]


@functools.lru_cache(1)
def others():
    home = HERE.parent / "src/placed"
    models = json.loads((home / "models.json").read_text())
    out = []
    for r in json.loads((home / "rows.json").read_text()):
        m = models[r["model"]]
        wide, _, deep = r["size"] if isinstance(r["size"], list) else [r["size"]] * 3
        city = {"both": 0, "today": 1, "solarpunk": 2}[r["world"]]
        if "solid" in m:
            c, s = math.cos(r["turn"]), math.sin(r["turn"])
            out.extend(
                (r["x"] + c * a * deep - s * b * wide, r["y"] + s * a * deep + c * b * wide, q * max(wide, deep), city)
                for a, b, q in m["solid"]
            )
            continue
        if m.get("wide"):
            out.append((r["x"], r["y"], m["wide"] * max(wide, deep), city))
            continue
        if not m.get("long"):
            continue
        long, q = m["long"][0] * wide, m["long"][1] * deep / 2
        n = max(1, math.ceil((long - 2 * q) / (q + 0.25)))
        for k in range(n + 1):
            u = (k / n - 0.5) * (long - 2 * q)
            out.append((r["x"] - math.sin(r["turn"]) * u, r["y"] + math.cos(r["turn"]) * u, q, city))
    return out


def within_others(rows):
    O = others()
    T = shapely.STRtree(shapely.points([o[:2] for o in O]))
    most = max(o[2] for o in O)
    K = {k["name"]: k for k in kinds()}
    bad = set()
    for n, (name, x, y, face, _, z, size, _) in enumerate(rows):
        k = K[name]
        if z is not None:
            continue
        for a, b, r in k["solid"]:
            p = (
                x + (math.cos(face) * a - math.sin(face) * b) * size,
                y + (math.sin(face) * a + math.cos(face) * b) * size,
            )
            if any(
                (not k["city"] or not O[q][3] or k["city"] == O[q][3])
                and math.dist(p, O[q][:2]) < O[q][2] + r * size - 0.08
                for q in T.query(shapely.Point(p), predicate="dwithin", distance=most + r * size)
            ):
                bad.add(n)
                break
    return bad


def start():
    taken = Taken()
    for x, y, r, city in others():
        taken.add(x, y, r, city, "placed")
    for x, y, *_ in json.loads((HERE / "cache/signals.json").read_text())["poles"]:
        taken.add(x, y, 0.25, 1, "signal")
    for x, y in doors():
        taken.add(x, y, 1.5, 0, "door")
    return taken


def keep(name, rows, box):
    if box is None:
        (HERE / f"cache/rows_{name}.json").write_text(json.dumps(rows, separators=(",", ":")))


@functools.lru_cache(1)
def solemn():
    out = [s for _, t, s in known() if t.get("memorial") == "war_memorial" or "War Memorial" in t.get("name", "")]
    for e in json.loads((HERE / "cache/ov_land_use.geojson").read_text())["features"]:
        if e["properties"].get("class") == "cemetery":
            out += [shapely.Polygon(local(r[0])).buffer(0) for r in rings(e["geometry"])]
    return shapely.STRtree(out)


def loud(rows):
    far = {k["name"]: k["hush"] for k in kinds() if "hush" in k}
    k = [n for n, r in enumerate(rows) if r[0] in far]
    return {
        k[n]
        for n in solemn().query(
            shapely.points([rows[n][1:3] for n in k]), predicate="dwithin", distance=[far[rows[n][0]] for n in k]
        )[0]
    }


def hushed(rows):
    gone = loud(rows)
    return [r for n, r in enumerate(rows) if n not in gone]


def lone(rows):
    lamps = [r[1:3] for r in rows if r[0].startswith("lamp")]
    T = shapely.STRtree(shapely.points(lamps)) if lamps else None
    near = lambda r: T is not None and len(T.query(shapely.Point(r[1:3]), predicate="dwithin", distance=4.0)) > 0
    return [r for r in rows if r[0] != "wood_pole" or not near(r)]


def rows(box=None):
    import gaps

    t = time.time()
    out = []
    K = kinds()
    taken = start()
    seen, lost, high = mapped(K, taken, out, box)
    n = collections.Counter(r[0] for r in out)
    first = len(out)
    keep("mapped", out, box)
    print(first, "mapped things in", round(time.time() - t), "s", flush=True)
    gaps.fill(K, taken, out, box)
    m = collections.Counter(r[0] for r in out[first:])
    print(len(out), "things in", round(time.time() - t), "s")
    for k in K:
        q = k["name"]
        print(f"{q:13} mapped {seen[q]:5} placed {n[q]:5} no room {lost[q]:4} on bridges {high[q]:3} by rule {m[q]:5}")
    return lone(hushed(out))


if __name__ == "__main__":
    rows(shapely.box(*map(float, sys.argv[1:5])) if len(sys.argv) > 4 else None)
