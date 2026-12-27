import json
import os
import re

import numpy as np
import shapely
from home import HERE
from land import local, world

OPEN = {"food_and_drink", "shopping", "lodging"}
ALSO = {
    "lifestyle_services/personal_or_beauty_service",
    "lifestyle_services/wellness_service",
    "lifestyle_services/animal_or_pet_service",
    "services_and_business/laundry_service",
    "services_and_business/printing_service",
    "arts_and_entertainment/arts_and_crafts_space",
    "arts_and_entertainment/nightlife_venue",
    "arts_and_entertainment/performing_arts_venue",
    "arts_and_entertainment/movie_theater",
    "sports_and_recreation/sport_or_fitness_facility",
    "travel_and_transportation/vehicle_service",
}
BASIC = {
    "bank",
    "bank_or_credit_union",
    "credit_union",
    "pharmacy_and_drug_store",
    "pharmacy",
    "post_office",
    "library",
    "optometrist",
    "dentist",
}
NOT = {"atm", "food_truck", "caterer", "mover"}
SHORT = {
    "st": "street",
    "ave": "avenue",
    "av": "avenue",
    "rd": "road",
    "dr": "drive",
    "blvd": "boulevard",
    "sq": "square",
    "w": "west",
    "e": "east",
    "n": "north",
    "s": "south",
    "pl": "place",
    "cres": "crescent",
    "prom": "promenade",
}
LOOSE = {
    "street",
    "avenue",
    "road",
    "drive",
    "boulevard",
    "square",
    "west",
    "east",
    "north",
    "south",
    "place",
    "rue",
    "ottawa",
    "on",
    "ontario",
    "unit",
    "suite",
    "the",
    "crescent",
    "promenade",
    "market",
}
SEEN = {"Ça va de soi": 200076679}  # read off a street photo: the house a name hangs on
SPELT = {"/a va de soi": "Ça va de soi"}


def words(t):
    return {SHORT.get(w, w) for w in re.findall(r"[a-zà-ÿ]+", (t or "").lower())}


def key(t):
    w = words(t)
    return frozenset(w - LOOSE) or frozenset(w - {"rue", "ottawa", "on", "ontario"})


def tidy(n):
    n = re.split(r"\s+[-–|:]\s+|\s*\(|\s*[|,]\s*", n.strip())[0].strip()
    n = re.sub(r"\s+(Inc|Ltd|Limited|LLC|Corp)\.?$", "", n, flags=re.I)
    n = (
        re.sub(r"\s+(Ottawa|Downtown|ByWard Market|Byward Market|Rideau|Sparks|Elgin|Bank)$", "", n)
        if len(n.split()) > 2
        else n
    )
    n = re.split(r"\s+/\s*", n)[0].replace('"', "") if n[:1] != "/" else n
    n = SPELT.get(n, n)
    return (
        n
        if len(n) <= 34
        else re.sub(
            r"(\s+(&|and|of|the|at|by|for|et|de|la|or|in|on))+$", "", n[:35].rsplit(" ", 1)[0], flags=re.I
        ).strip(" -/&,")
    )


def numbered(a):
    """The number and the street of a written address: 329 for "Unit 2, 329 Bank St"."""
    for part in (a or "").split(","):
        m = re.match(r"\s*(?:\w+\s*-\s*)?(\d+)\s*[A-Za-z]?\s+(.*\D.*)", part)
        if m and key(m[2]):
            return int(m[1]), key(re.split(r"\s+(?:unit|suite|ste|#)", m[2], flags=re.I)[0])
    return None, frozenset()


def rising(a, d, points):
    """+1 when the house numbers of a street rise along the wall that starts at a in direction d, -1 when they fall, 0 when nothing says so."""
    if len(points) < 4:
        return 0
    t = np.array([(x - a[0]) * d[0] + (y - a[1]) * d[1] for x, y, _ in points])
    n = np.array([float(v) for _, _, v in points])
    r = np.corrcoef(t, n)[0, 1] if t.std() > 8 and n.std() > 1 else 0
    return int(np.sign(r)) if abs(r) > 0.6 else 0


def ordered(names, up):
    """Names along a wall in the order of their house numbers; the places they take stay, and a name without a number keeps its own."""
    slots = sorted(names, key=lambda v: v[0])
    own = [k for k, v in enumerate(slots) if v[4] is not None]
    out = list(slots)
    if up:
        for k, v in zip(own, sorted((slots[k] for k in own), key=lambda v: (up * v[4], v[0]))):
            out[k] = (slots[k][0], *v[1:])
    return out


def shops():
    f = HERE / "cache/shops2.json"
    if f.exists():
        return json.loads(f.read_text())
    P, T, L, Lt, W, Wt = world()
    streets = [
        (l, key(t.get("name")), t)
        for l, t in L
        if t.get("name") and t["highway"] not in ("motorway", "motorway_link", "trunk_link")
    ]
    S = shapely.STRtree([l for l, _, _ in streets])
    F = []
    for e in json.loads((HERE / "cache/ov_place.geojson").read_text())["features"]:
        p = e["properties"]
        h = (p.get("taxonomy") or {}).get("hierarchy") or [""]
        b = p.get("basic_category") or ""
        n = ((p.get("names") or {}).get("primary") or "").strip()
        if (
            not tidy(n)
            or b in NOT
            or not (h[0] in OPEN or "/".join(h[:2]) in ALSO or b in BASIC)
            or (p.get("confidence") or 0) < 0.6
            or p.get("operating_status") in ("permanently_closed",)
        ):
            continue
        x, y = local([e["geometry"]["coordinates"]])[0]
        if abs(x) < 1400 and abs(y) < 1400:
            a = (p.get("addresses") or [{}])[0].get("freeform") or ""
            F.append((x, y, tidy(n), h[0] + "/" + b, p["confidence"], a, p.get("version") or 0))
    N = {}
    for e in json.loads((HERE / "cache/ov_address.geojson").read_text())["features"]:
        q = e["properties"]
        m = re.match(r"\d+", q.get("number") or "")
        if m and q.get("street"):
            x, y = local([e["geometry"]["coordinates"]])[0]
            N.setdefault(key(q["street"]), []).append((float(x), float(y), int(m[0])))
    seen = {}
    for r in sorted(F, key=lambda r: -r[4]):
        k = re.sub(r"[^a-z0-9]", "", r[2].lower())[:12]
        if not any(np.hypot(r[0] - q[0], r[1] - q[1]) < 60 for q in seen.get(k, [])):
            seen.setdefault(k, []).append(r)
    F = [r for v in seen.values() for r in v]
    walls = {}
    got = 0
    named = 0

    def sides(i):
        if i in walls:
            return walls[i]
        q = shapely.geometry.polygon.orient(P[i][1], 1.0)
        c = np.array(q.simplify(0.35).exterior.coords)
        out = []
        for a, b in zip(c[:-1], c[1:]):
            l = np.hypot(*(b - a))
            if l < 3.2:
                continue
            n = np.array([b[1] - a[1], a[0] - b[0]]) / l
            m = (a + b) / 2
            ray = shapely.LineString([m + n * 0.4, m + n * 24])
            block = [k for k in T.query(ray, predicate="intersects") if P[k][1].intersection(ray).length > 0.5]
            near = min((P[k][1].distance(shapely.Point(m)) for k in block), default=99)
            far = [
                (shapely.Point(m).distance(streets[k][0].intersection(ray)), streets[k][1])
                for k in S.query(ray, predicate="intersects")
            ]
            far = [v for v in far if v[0] < near]
            if far:
                out.append((a, b, l, n, {k for _, k in far}, min(d for d, _ in far), []))
        walls[i] = out
        return out

    for r in F:
        x, y, n, kind, sure, addr, _ = r
        pt = shapely.Point(x, y)
        number, street = numbered(addr)
        street = street or key(re.sub(r"^[\d\w\-]*\d[\w\-]*\s+", "", addr.split(",")[0]))
        best = None
        spots = [shapely.Point(u, v) for u, v, k in N.get(street, []) if k == number and np.hypot(u - x, v - y) < 60]
        homes = (
            {k for k, p in enumerate(P) if p[0] == SEEN[n]}
            if n in SEEN
            else {int(i) for q in spots for i in T.query(q, predicate="intersects")}
        )
        for i in {int(i) for i in T.query(pt, predicate="dwithin", distance=22)} | homes:
            d0 = P[i][1].distance(pt)
            for s in sides(int(i)):
                a, b, l, nn, ks, df, _ = s
                t = float(np.clip(np.dot([x - a[0], y - a[1]], b - a) / l, 0, l))
                d = float(np.hypot(*(a + (b - a) / l * t - [x, y])))
                same = bool(street) and any(street & k for k in ks)
                cost = d + d0 * 1.6 - (18 if same else 0) - ((99 if n in SEEN else 16) if i in homes else 0)
                if d < (60 if i in homes else 38) and (best is None or cost < best[0]):
                    best = (cost, int(i), s, t, same)
        if best:
            best[2][6].append((best[3], n, kind, sure, number, street))
            got += 1
            named += best[4]
    out = []
    for i, ss in walls.items():
        for a, b, l, n, ks, _, list1 in ss:
            room = max(1, int(l / 4.2))
            keep = sorted(list1, key=lambda v: -v[3])[:room]
            main = max((v[5] for v in keep), key=[v[5] for v in keep].count, default=frozenset())
            c = (a + b) / 2
            keep = ordered(
                [v if v[5] == main else (*v[:4], None, v[5]) for v in keep],
                rising(a, (b - a) / l, [q for q in N.get(main, []) if np.hypot(q[0] - c[0], q[1] - c[1]) < 220]),
            )
            m = len(keep)
            if not m:
                continue
            w = min(l / m, 9.5)
            at = np.array([k[0] for k in keep])
            pos = np.clip(at, w / 2, l - w / 2)
            for _ in range(40):
                for k in range(m - 1):
                    over = w - (pos[k + 1] - pos[k])
                    if over > 0:
                        pos[k] -= over / 2
                        pos[k + 1] += over / 2
                pos = np.clip(pos, w / 2, l - w / 2)
            pos = pos if (np.diff(pos) > w * 0.8).all() else (np.arange(m) + 0.5) * l / m
            for q, (t, name, kind, sure, _, _) in zip(pos, keep):
                c = a + (b - a) / l * q
                u = (b - a) / l
                out.append(
                    [
                        round(float(c[0] - u[0] * w / 2), 2),
                        round(float(c[1] - u[1] * w / 2), 2),
                        round(float(c[0] + u[0] * w / 2), 2),
                        round(float(c[1] + u[1] * w / 2), 2),
                        name,
                        kind,
                    ]
                )
    d = HERE / f"cache/tmp_shops_{os.getpid()}"
    d.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    os.replace(d, f)
    print(len(F), "places", got, "on a wall", named, "on the street of their address", len(out), "signs")
    return out


if __name__ == "__main__":
    import time

    t = time.time()
    o = shops()
    print(round(time.time() - t, 1), "s")
    near = [s for s in o if 330 < s[0] < 420 and 680 < s[1] < 800]
    print(len(near))
    [print(*s) for s in near[:24]]
