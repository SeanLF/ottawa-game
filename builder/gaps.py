import collections
import math

import numpy as np
import shapely

import drawn
import place
import shops
from land import world

STEP = 4.0
EASY = {"residential", "tertiary", "secondary", "primary", "unclassified", "living_street", "pedestrian"}
WALK = 1.8
FOOD = (
    "cafe",
    "coffee",
    "restaurant",
    "bar",
    "pub",
    "bakery",
    "ice_cream",
    "brewery",
    "bistro",
    "tea",
    "dessert",
    "diner",
    "pizza",
)


def fronts():
    s = shops.shops()
    return s, shapely.STRtree([shapely.LineString([q[:2], q[2:4]]) for q in s])


def edges(names, name, keep, low, box):
    P, T, L, Lt, W, Wt = world()
    out = []
    for l, t in L:
        if (
            t["highway"] not in EASY
            or not t.get("name")
            or t.get("bridge") not in (None, "no")
            or l.length < 9
            or (box is not None and not l.intersects(box))
        ):
            continue
        s = np.arange(STEP / 2, l.length, STEP)
        p = shapely.get_coordinates(shapely.line_interpolate_point(l, s))
        d = shapely.get_coordinates(
            shapely.line_interpolate_point(l, np.minimum(s + 0.5, l.length))
        ) - shapely.get_coordinates(shapely.line_interpolate_point(l, np.maximum(s - 0.5, 0)))
        d /= np.hypot(*d.T)[:, None] + 1e-9
        for side in (1, -1):
            n = np.c_[-d[:, 1], d[:, 0]] * side
            o = np.arange(1.0, 17, 0.5)
            f, ok = drawn.sample((p[None] + n[None] * o[:, None, None]).reshape(-1, 2), (name,))
            hit = (ok & (f[name] <= -low)).reshape(len(o), -1)
            far = np.where(hit.any(0), o[hit.argmax(0)], np.nan)
            out.append((l, t, side, s, p, n, far))
    return out


def corners(box):
    P, T, L, Lt, W, Wt = world()
    at = collections.defaultdict(dict)
    for l, t in L:
        if (
            t["highway"] not in EASY
            or not t.get("name")
            or t.get("bridge") not in (None, "no")
            or (box is not None and not l.intersects(box))
        ):
            continue
        c = np.array(l.coords)
        for k, q in enumerate(c):
            for o in (k - 1, k + 1):
                if 0 <= o < len(c) and np.hypot(*(c[o] - q)) > 0.3:
                    at[round(q[0], 1), round(q[1], 1)].setdefault(t["name"], []).append(
                        math.atan2(c[o][1] - q[1], c[o][0] - q[0])
                    )
    out = []
    for q, names in sorted(at.items()):
        if len(names) < 2 or any(
            math.hypot(q[0] - a[0], q[1] - a[1]) < 30 and set(names) & set(b) for a, b in out[-400:]
        ):
            continue
        out.append((q, names))
    return out


def corner(x, y, reach=6.0, deep=3.0):
    g = np.arange(-reach, reach + 0.5, 0.5)
    p = np.stack(np.meshgrid(g, g), -1).reshape(-1, 2)
    p = p[np.hypot(*p.T) <= reach]
    f, ok = drawn.sample(p + [x, y], ("road",))
    return bool((ok & (f["road"] <= -deep)).any())


def wedges(q, names, rng):
    ways = sorted({round(a % (2 * math.pi), 2) for v in names.values() for a in v})
    gap = [(ways[(k + 1) % len(ways)] - a) % (2 * math.pi) or 2 * math.pi for k, a in enumerate(ways)]
    good = [k for k, g in enumerate(gap) if 0.7 < g < 2.6] or [int(np.argmax(gap))]
    first = int(rng.integers(len(good)))
    for k in good[first:] + good[:first]:
        a = ways[k] + gap[k] / 2
        d = np.array([math.cos(a), math.sin(a)])
        o = np.arange(3, 34, 0.5)
        f, ok = drawn.sample(np.array(q) + d * o[:, None], ("road",))
        for h in np.flatnonzero(ok & (f["road"] < -1.0)):
            if corner(*(p := np.array(q) + d * o[h])):
                yield p, a
                break


def wedge(q, names, rng):
    return next(wedges(q, names, rng), None)


def signs(kinds, taken, rows, box, rng):
    for q, names in corners(box):
        for w in wedges(q, names, rng):
            at = place.settle(*w[0], kinds["street_post"], taken) if corner(*w[0]) else None
            if at is not None and corner(*at):
                break
        else:
            continue
        sd = place.seed(q)
        place.put(kinds["street_post"], *at, w[1], sd, taken, rows)
        for (name, ways), blade in zip(sorted(names.items()), ("blade_high", "blade_low")):
            a = min(ways, key=lambda v: abs(math.remainder(v - w[1] - math.pi, 2 * math.pi)))
            place.put(kinds[blade], *at, a - math.pi / 2, sd, taken, rows, words=[name])


def patios(kinds, taken, rows, box, rng):
    S, T = fronts()
    P, PT, *_ = world()
    open_ = [
        (s, t)
        for i, t, s in place.known()
        if t.get("outdoor_seating") not in (None, "no") or t.get("leisure") == "outdoor_seating"
    ]
    told = shapely.STRtree([s for s, _ in open_])
    n = 0
    for ax, ay, bx, by, name, sort in S:
        if not any(f in sort for f in FOOD) or (box is not None and not box.contains(shapely.Point(ax, ay))):
            continue
        a, b = np.array([ax, ay]), np.array([bx, by])
        wide = np.hypot(*(b - a))
        u = (b - a) / wide
        m = (a + b) / 2
        o = np.array([u[1], -u[0]])
        sd = place.seed(name, round(ax), round(ay))
        sure = len(told.query(shapely.Point(m), predicate="dwithin", distance=14)) > 0
        if any(P[k][1].contains(shapely.Point(m + o * 0.8)) for k in PT.query(shapely.Point(m + o * 0.8))):
            o = -o
        if not sure and sd / 9973 > (0.6 if "caf" in sort or "coffee" in sort else 0.34):
            continue
        kind = kinds["patio_shade" if (sd // 7) % 3 else "patio"]
        face = math.atan2(o[1], o[0])
        many = max(1, min(4, int(wide / 2.1)))
        for k in range(many):
            x, y = m + u * (k - (many - 1) / 2) * 2.1 + o * 2.75
            at = place.settle(x, y, {**kind, "reach": 1.3}, taken, face)
            if at:
                place.put(kind, *at, face, sd, taken, rows)
                n += 1
    return n


def stroll(kinds, taken, rows, E, where, near, box, rng, gap):
    K = [k for k in kinds.values() if k.get("fill", {}).get("where") == where]
    city = 2 if where == "way" else 1
    count = collections.Counter()
    for l, t, side, s, p, n, far in E:
        next_ = rng.uniform(0, gap(*p[0]))
        for k in range(len(s)):
            if s[k] < next_ or np.isnan(far[k]):
                continue
            q = p[k] + n[k] * far[k]
            if box is not None and not box.contains(shapely.Point(q)):
                continue
            shop = near(q)
            if where == "shops" and not shop:
                continue
            next_ = s[k] + gap(*q) * rng.uniform(0.75, 1.3)
            w = []
            for c in K:
                f = c["fill"]
                w.append(
                    0
                    if taken.any(*q, f["apart"] * rng.uniform(0.95, 1.3), f.get("like", [c["name"]]), city)
                    else f["weight"]
                    * (f.get("shops", 1) if shop else 1)
                    * (f.get("homes", 1) if t["highway"] == "residential" else 1)
                )
            if not sum(w):
                continue
            c = K[int(rng.choice(len(K), p=np.array(w) / sum(w)))]
            face = math.atan2(-n[k][1], -n[k][0])
            sd = int(rng.integers(9973))
            u = np.array([-n[k][1], n[k][0]])
            m = c["fill"].get("row", 1)
            deep = max(abs(f[0]) + f[2] for f in c.get("foot", [[0, 0, c["room"]]]))
            ideal = q + n[k] * (deep * (0.75 if where == "way" else 0.3))
            turn = face + (math.pi if where == "shops" and c["name"] != "meter" and rng.random() < 0.5 else 0)
            for j in range(m):
                at = place.settle(*(ideal + u * (j - (m - 1) / 2) * 2.1), c, taken, turn)
                if at is None:
                    continue
                place.put(c, *at, turn, sd, taken, rows)
                count[c["name"]] += 1
                for extra in c["fill"].get("with", ()):
                    rows.append(
                        [
                            extra,
                            round(at[0], 2),
                            round(at[1], 2),
                            round(math.remainder(turn, 2 * math.pi), 3),
                            sd,
                            None,
                            1.0,
                            [],
                        ]
                    )
    return count


def lamps(kinds, taken, rows, E, box):
    c = kinds["lamp_low"]
    for l, t, side, s, p, n, far in E:
        for k in range(0 if side > 0 else 3, len(s), 6):
            if np.isnan(far[k]):
                continue
            q = p[k] + n[k] * (far[k] + 0.3)
            if taken.any(*q, 13 + 11 * min(1, max(0, (math.hypot(*q) - 700) / 900)), ["lamp_low"], 2) or (
                box is not None and not box.contains(shapely.Point(q))
            ):
                continue
            at = place.settle(*q, {**c, "reach": 1.6}, taken)
            if at:
                place.put(c, *at, math.atan2(-n[k][1], -n[k][0]), place.seed(round(q[0]), round(q[1])), taken, rows)


def lit(kinds, taken, rows, E, box):
    count = collections.Counter()
    there = place.Near()
    own = place.Near()
    [there.add(r[1:3]) for r in rows if kinds[r[0]].get("family") == "lamp"]
    for c in kinds.values():
        g = c.get("gap")
        if not g:
            continue
        for l, t, side, s, p, n, far in E:
            if side < 0 or t["highway"] not in g["on"]:
                continue
            last = -99
            for k in range(1, len(s)):
                if np.isnan(far[k]) or s[k] - last < g["pace"]:
                    continue
                q = p[k] + n[k] * (far[k] + 0.1)
                if (
                    there.within(*q, g["mapped"])
                    or own.within(*q, g["own"])
                    or (box is not None and not box.contains(shapely.Point(q)))
                ):
                    continue
                at = place.settle(*q, {**c, "reach": 2.4}, taken)
                if at is None or there.within(*at, g["mapped"]) or own.within(*at, g["own"]):
                    continue
                place.put(c, *at, math.atan2(-n[k][1], -n[k][0]), place.seed(round(q[0]), round(q[1])), taken, rows)
                own.add(at)
                last = s[k]
                count[c["name"]] += 1
    return count


def fill(K, taken, rows, box=None):
    kinds = {k["name"]: k for k in K}
    rng = np.random.default_rng(3000)
    S, T = fronts()
    near = lambda q: len(T.query(shapely.Point(q), predicate="dwithin", distance=11)) > 0
    import roadside

    roadside.put(kinds, taken, rows, box)
    today = edges(None, "road", EASY, 0.9, box)
    print("our own lamps", dict(lit(kinds, taken, rows, today, box)), flush=True)
    signs(kinds, taken, rows, box, rng)
    print("street names", len(rows), flush=True)
    patios(kinds, taken, rows, box, rng)
    print("patios", len(rows), flush=True)
    C = corners(box)
    for name in ("bin", "news", "pointer"):
        c = kinds[name]
        f = c["fill"]
        for q, names in C:
            if (
                rng.random() > f["weight"]
                or (c["city"] == 1 and len(T.query(shapely.Point(q), predicate="dwithin", distance=32)) == 0)
                or taken.any(*q, f["apart"], [name], c["city"])
            ):
                continue
            w = wedge(q, names, rng)
            at = w and place.settle(
                *(w[0] + np.array([math.cos(w[1]), math.sin(w[1])]) * 0.4), {**c, "reach": 4}, taken
            )
            if at:
                place.put(c, *at, w[1] + math.pi, place.seed(q, name), taken, rows)
    stroll(kinds, taken, rows, today, "shops", near, box, rng, lambda x, y: 9.0)
    place.keep("today", rows, box)
    print("shop streets", len(rows), flush=True)
    dream = edges(None, "way", EASY, 0.35, box)
    lamps(kinds, taken, rows, dream, box)
    print("low lamps", len(rows), flush=True)
    print(
        stroll(
            kinds,
            taken,
            rows,
            dream,
            "way",
            near,
            box,
            rng,
            lambda x, y: 9 + 22 * min(1, max(0, (math.hypot(x, y) - 900) / 1900)),
        )
    )
