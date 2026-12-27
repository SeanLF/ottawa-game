"""Where every court, field, diamond and skatepark is: uv run --with opencv-python-headless --with shapely --with pyproj --with scipy --with pillow python tools/pitches.py <pitch folder> <grow folder> <out>."""

import collections
import json
import math
import pathlib
import sys

sys.dont_write_bytecode = True
import numpy as np
import shapely
from shapely.geometry.polygon import orient

HERE = pathlib.Path(__file__).resolve().parent.parent
SPORTS = {
    "basketball": "basketball",
    "soccer": "soccer",
    "american_football": "football",
    "canadian_football": "football",
    "baseball": "baseball",
    "softball": "softball",
    "beachvolleyball": "volleyball",
    "skateboard": "skate",
    "multi": "multi",
}
KIND = {"baseball": "diamond", "softball": "diamond"}
LEAST = {"basketball": (6, 6), "soccer": (15, 10), "football": (30, 18), "volleyball": (8, 6), "skate": (5, 4)}
# A square outline whose backstop stands at the other corner in the air photo.
BACKWARDS = [(2837.52, 891.75)]


def main(pitch, grow, out):
    sys.path.insert(0, str(grow))
    from land import local, rings

    import rinks
    from courts import photo

    rinks.TILE = json.loads((grow / "cache/city/tiles.json").read_text())["prefix"]
    look = rinks.look
    O = json.loads((pitch / "osm-geom.json").read_text())
    O = O.get("elements", O) if isinstance(O, dict) else O

    def city(*n):
        return [
            (np.array(local([[f["geometry"]["x"], f["geometry"]["y"]]])[0]), f["attributes"])
            for k in n
            for f in json.loads((pitch / f"city-{k}.json").read_text())["features"]
            if f.get("geometry")
        ]

    diamonds, courts, fields = city(1, 2), city(3), city(19, 20)
    water = shapely.unary_union(
        [
            shapely.Polygon(local(q[0]), [local(h) for h in q[1:]]).buffer(0)
            for f in json.loads((grow / "cache/ov_water.geojson").read_text())["features"]
            if f["properties"].get("subtype") in ("river", "canal", "lake", "pond", "water", "reservoir", "stream")
            for q in rings(f["geometry"])
        ]
    )
    shapely.prepare(water)
    yards = shapely.unary_union(
        [shapely.Polygon(y["ring"]) for y in json.loads((HERE / "src/courts/places.json").read_text())["yards"]]
    )

    def near(rows, at, reach=60):
        got = [(math.hypot(*(p - at)), k) for k, (p, _) in enumerate(rows)]
        d, k = min(got)
        return rows[k] if d < reach else None

    def grounded(shape):
        x0, y0, x1, y1 = shape.bounds
        X, Y = np.meshgrid(np.linspace(x0, x1, 9), np.linspace(y0, y1, 9))
        return bool(np.isfinite(look(X.ravel(), Y.ravel(), "ground")).all())

    def rect(x, y, a, u0, v0, u1, v1):
        c, s = math.cos(a), math.sin(a)
        return shapely.Polygon(
            [(x + u * c - v * s, y + u * s + v * c) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
        )

    def shape_of(p):
        x, y = p["at"]
        l, w = p["size"]
        if KIND.get(p["sport"]) == "diamond":
            return rect(x, y, p["turn"] - math.pi / 4, -3, -3, w, w)
        return rect(x, y, p["turn"], -l / 2, -w / 2, l / 2, w / 2)

    def outline(e):
        g = e.get("geometry")
        if not g or len(g) < 4:
            return None
        q = shapely.Polygon(local([[p["lon"], p["lat"]] for p in g])).buffer(0)
        return max(getattr(q, "geoms", [q]), key=lambda q: q.area)

    def frame(q):
        P = np.array(q.minimum_rotated_rectangle.exterior.coords)[:4]
        e = [P[1] - P[0], P[2] - P[1]]
        k = int(np.hypot(*e[1]) > np.hypot(*e[0]))
        a = math.atan2(e[k][1], e[k][0]) % math.pi
        x, y = P.mean(0)
        l, w = float(np.hypot(*e[k])), float(np.hypot(*e[1 - k]))
        if q.area < 0.9 * l * w:
            wide = q.buffer(0.5)
            for s in np.arange(1, 0.3, -0.02):
                for cx, cy in ((x, y), (q.centroid.x, q.centroid.y)):
                    if wide.contains(rect(cx, cy, a, -l * s / 2, -w * s / 2, l * s / 2, w * s / 2)):
                        return cx, cy, a, l * s, w * s
        return x, y, a, l, w

    def clay_at(x, y, h):
        pic = photo(x, y, h)
        g, red = pic[..., 1].astype(int), pic[..., 2].astype(int)
        return (red > g + 3) & (red > 100)

    def bare(at, a):
        """The share of clay in the photo where the infield of a diamond with home here would lie."""
        clay = clay_at(*at, 24)
        n = len(clay)
        X, Y = np.meshgrid((np.arange(n) + 0.5) / 8 - 24, 24 - (np.arange(n) + 0.5) / 8)
        r = np.hypot(X, Y)
        return float(clay[(r > 5) & (r < 22) & (np.cos(np.arctan2(Y, X) - a) > math.cos(0.6))].mean())

    def corner(q):
        """Home plate: where two long sides meet near 90 degrees, also across the cut a backstop makes; the one with the infield's clay, else the cut one, else the longest."""
        R = np.array(orient(q.simplify(1.2), 1.0).exterior.coords)[:-1]
        n = len(R)
        E = [R[(k + 1) % n] - R[k] for k in range(n)]
        L = [float(np.hypot(*e)) for e in E]
        got = []
        right = False
        for i in range(n):
            between = 0.0
            cut = [R[(i + 1) % n]]
            for step in range(1, n):
                j = (i + step) % n
                if L[j] >= 15 and L[i] >= 15 or step == 1:
                    d = E[i][0] * E[j][1] - E[i][1] * E[j][0]
                    if abs(d) > 1e-6:
                        X = R[i] + E[i] * (((R[j] - R[i])[0] * E[j][1] - (R[j] - R[i])[1] * E[j][0]) / d)
                        u, v = R[i] - X, R[(j + 1) % n] - X
                        lu, lv = np.hypot(*u), np.hypot(*v)
                        turn = math.degrees(math.atan2(v[0] * u[1] - v[1] * u[0], u @ v))
                        if 70 <= turn <= 110:
                            right = True
                            m = u / lu + v / lv
                            m /= np.hypot(*m)
                            deep = max(0.0, float(np.mean([(c - X) @ m for c in cut]))) if step > 1 else 0.0
                            if min(L[i], L[j]) >= 15:
                                got.append(
                                    (
                                        float(lu + lv),
                                        -abs(turn - 90),
                                        X + m * deep,
                                        math.atan2(m[1], m[0]),
                                        float(max(lu, lv) - deep),
                                        float(min(lu, lv) - deep),
                                        step > 1,
                                    )
                                )
                between += L[j]
                cut.append(R[(j + 1) % n])
                if between > 14:
                    break
        if not right:
            return "no corner near 90"
        if not got:
            return "too small"
        clay = sorted(((bare(c[2], c[3]), k) for k, c in enumerate(got)), reverse=True)
        best = (
            got[clay[0][1]]
            if clay[0][0] >= 0.4 and (len(clay) < 2 or clay[0][0] - clay[1][0] >= 0.15)
            else max([c for c in got if c[6]] or got, key=lambda c: c[:2])
        )
        x0, y0, x1, y1 = q.bounds
        h = max(x1 - x0, y1 - y0) / 2 + 2
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        n = len(photo(mx, my, h))
        X, Y = np.meshgrid(mx + (np.arange(n) + 0.5) / 8 - h, my + h - (np.arange(n) + 0.5) / 8)
        if (
            bare(best[2], best[3]) < 0.02
            and clay_at(mx, my, h)[shapely.contains_xy(q, X.ravel(), Y.ravel()).reshape(n, n)].mean() > 0.1
        ):
            return "infield away from every corner"
        return best[2], best[3], best[4], best[5]

    found = collections.Counter()
    skipped = collections.Counter()
    rows = []
    for e in O:
        t = e.get("tags", {})
        said = t.get("sport", "").split(";")
        if t.get("leisure") == "skatepark":
            said = ["skateboard"]
        if {"tennis", "pickleball"} & set(said):
            found["tennis/pickleball"] += 1
            skipped["tennis/pickleball", "drawn by src/courts"] += 1
            continue
        if said == ["volleyball"] and t.get("surface") == "sand":
            said = ["beachvolleyball"]
        sport = next((SPORTS[s] for s in said if s in SPORTS and s != "multi"), None) or (
            "multi" if "multi" in said else None
        )
        if not sport:
            found["other"] += 1
            skipped["other", "not a sport we draw"] += 1
            continue
        q = outline(e)
        at = np.array(
            [q.centroid.x, q.centroid.y] if q else local([[e["lon"], e["lat"]]])[0] if "lon" in e else [np.nan, np.nan]
        )
        kind = KIND.get(sport, sport)
        found[kind] += 1
        if t.get("indoor") not in (None, "no") or t.get("covered") not in (None, "no") or t.get("building"):
            skipped[kind, "indoor or covered"] += 1
            continue
        if q is None:
            skipped[kind, "no outline"] += 1
            continue
        if not grounded(q):
            skipped[kind, "outside the ground"] += 1
            continue
        rows.append((sport, t, q, at, said))
    places = []
    rinks_ = shapely.unary_union(
        [shapely.Polygon(r["ring"]) for r in json.loads((HERE / "src/rinks/places.json").read_text())]
    )
    drives = {
        "motorway",
        "trunk",
        "primary",
        "secondary",
        "tertiary",
        "unclassified",
        "residential",
        "living_street",
        "service",
    }
    roads = shapely.STRtree(
        [
            shapely.LineString(c)
            for c, t in json.loads((grow / "cache/world4.json").read_text())[1]
            if t.get("highway") in drives
        ]
    )

    def off_road(x, y):
        p = shapely.Point(x, y)
        return roads.geometries[roads.nearest(p)].distance(p)

    def add(p, q, kind):
        shape = shape_of(p)
        if not grounded(shape):
            skipped[kind, "outside the ground"] += 1
        elif shape.intersects(yards):
            skipped[kind, "in a tennis yard"] += 1
        elif water.intersects(shape):
            skipped[kind, "on water"] += 1
        else:
            if shape.intersects(rinks_):
                p["rink"] = True
            places.append((kind, q.area, shape, p))

    for sport, t, q, at, said in sorted(rows, key=lambda r: (r[0] == "multi", -r[2].area)):
        if sport == "multi":
            had = near(courts, at, 40)
            if not had or any(
                k == "basketball" and math.hypot(*(np.array(p["at"]) - at)) < 40 for k, _, _, p in places
            ):
                skipped["multi", "no basketball of its own in the city's list"] += 1
                continue
            found["multi"] -= 1
            found["basketball"] += 1
            sport = "basketball"
        kind = KIND.get(sport, sport)
        name = None
        if kind == "diamond":
            c = corner(q)
            if isinstance(c, str):
                skipped[kind, c] += 1
                continue
            home, a, long, short = c
            said_ = near(diamonds, at)
            if any(math.dist(home, b) < 5 for b in BACKWARDS):
                d = math.hypot(long, short)
                home = (home[0] + d * math.cos(a), home[1] + d * math.sin(a))
                a -= math.pi
            if said_:
                a_ = said_[1]
                name = a_.get("PARKNAME") or a_.get("SCHOOL_NAME")
                sport = "baseball" if a_.get("DIAMOND_TYPE") == "baseball" else "softball"
            p = dict(sport=sport, at=home, turn=a, size=[long, short])
        else:
            x, y, a, l, w = frame(q)
            if l < LEAST[sport][0] or w < LEAST[sport][1]:
                skipped[kind, "too small"] += 1
                continue
            p = dict(sport=sport, at=(x, y), turn=a, size=[l, w])
            if sport == "basketball":
                had = near(courts, at)
                hoops = t.get("hoops")
                type_ = str(had[1].get("COURT_TYPE")) if had else ""
                if had:
                    name = had[1].get("PARKNAME")
                if l < 20 or hoops == "1" or (hoops != "2" and l < 28 and ("Half" in type_ or "Key" in type_)):
                    p["half"] = True
                    dx, dy = math.cos(a) * l / 2, math.sin(a) * l / 2
                    if off_road(x + dx, y + dy) < off_road(x - dx, y - dy):
                        p["turn"] = a - math.pi
            elif sport in ("soccer", "football"):
                had = near(fields, at)
                post = str(had[1].get("POST_TYPE") or "").strip() if had else ""
                if had:
                    name = had[1].get("PARKNAME") or had[1].get("SCHOOL_NAME")
                both = "soccer" in said and any("football" in s for s in said)
                post = {"soccer": "soccer", "football": "football", "both": "combo", "none": None}.get(
                    post, "combo" if both else sport
                )
                if post:
                    p["posts"] = post
        if name and name.strip():
            p["name"] = name.strip()
        p["at"] = [round(float(v), 2) for v in p["at"]]
        p["turn"] = round(float(p["turn"]), 4)
        p["size"] = [round(float(v), 2) for v in p["size"]]
        add(p, q, kind)
    keep = []
    for kind, area, shape, p in sorted(places, key=lambda r: -r[1]):
        if any(
            k == kind
            and (math.dist(p["at"], o["at"]) < 6 or shape.intersection(s).area > 0.5 * min(shape.area, s.area))
            for k, _, s, o in keep
        ):
            skipped[kind, "twice in one spot"] += 1
        else:
            keep.append((kind, area, shape, p))
    rows = sorted((p for *_, p in keep), key=lambda p: (p["sport"], p["at"]))
    out.write_text(
        '{"places":[\n' + ",\n".join(json.dumps(p, separators=(",", ":"), ensure_ascii=False) for p in rows) + "\n]}\n"
    )
    drawn = collections.Counter(KIND.get(p["sport"], p["sport"]) for p in rows)
    print(f"{'sport':<18}{'found':>6}{'drawn':>6}  skipped")
    for k in sorted(found, key=lambda k: -found[k]):
        print(
            f"{k:<18}{found[k]:>6}{drawn[k]:>6}  "
            + ", ".join(f"{n} {why}" for (kk, why), n in sorted(skipped.items()) if kk == k)
        )
    print("under a rink in winter:", sum(bool(p.get("rink")) for p in rows))
    print(
        "half courts",
        sum(1 for p in rows if p.get("half")),
        "baseball",
        sum(p["sport"] == "baseball" for p in rows),
        "softball",
        sum(p["sport"] == "softball" for p in rows),
        "posts",
        dict(collections.Counter(p.get("posts") for p in rows if p["sport"] in ("soccer", "football"))),
    )


if __name__ == "__main__":
    main(*map(pathlib.Path, sys.argv[1:4]))
