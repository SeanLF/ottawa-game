import collections
import json
import pathlib
import re
import sys
import unicodedata

HERE = pathlib.Path(__file__).resolve().parent
KEEP = HERE / "cache/finds"
RELEASE = "2026-12-16.0"
REGION = (-76.36, 44.96, -75.24, 45.68)
WANT = {
    "division": ("divisions", ["geometry", "names", "subtype", "class", "population"]),
    "place": ("places", ["geometry", "names", "confidence", "basic_category", "taxonomy", "operating_status"]),
    "segment": ("transportation", ["geometry", "names", "subtype", "class"]),
    "address": ("addresses", ["geometry", "street", "number"]),
    "land_use": ("base", ["geometry", "names", "subtype", "class"]),
    "infrastructure": ("base", ["geometry", "names", "subtype", "class"]),
}


def table(kind):
    import pyarrow.parquet as pq

    f = KEEP / f"{kind}.parquet"
    if f.exists():
        return pq.read_table(f)
    import pyarrow.compute as pc
    import pyarrow.dataset as ds
    from overturemaps import core

    theme, cols = WANT[kind]
    west, south, east, north = REGION
    b = lambda k: pc.field("bbox", k)
    keep = (b("xmin") < east) & (b("xmax") > west) & (b("ymin") < north) & (b("ymax") > south)
    if "names" in cols:
        keep = keep & pc.field("names", "primary").is_valid()
    files = core._get_files_from_stac(theme, kind, core.BBox(*REGION), RELEASE)
    t = (
        ds.dataset(files, filesystem=core._s3_filesystem(20, 60))
        .to_table(columns=cols, filter=keep)
        .replace_schema_metadata(None)
    )
    KEEP.mkdir(parents=True, exist_ok=True)
    w = f.with_suffix(".tmp")
    pq.write_table(t, w, compression="zstd")
    w.replace(f)
    return t


GROUP = {"shopping": "shop", "food_and_drink": "food", "lodging": "hotel", "geographic_entities": "park"}
SIGHTS = "art_gallery museum theatre_venue stadium_arena movie_theater music_venue performing_arts_venue zoo amusement_park casino monument cultural_center lighthouse memorial_site sculpture_statue fairgrounds".split()
KIND = {
    "shopping_mall": "mall",
    **dict.fromkeys(SIGHTS, "sight"),
    "library": "place",
    "historic_site": "place",
    "festival_venue": "place",
    "event_venue": "place",
    "hospital": "place",
    "community_center": "place",
    "airport": "place",
    "public_plaza": "place",
    "embassy": "place",
    "courthouse": "place",
    "police_station": "place",
    "fire_station": "place",
    "gas_station": "place",
    "pharmacy_and_drug_store": "shop",
    "swimming_pool": "place",
    "skating_rink": "place",
    "sport_field": "park",
    "golf_course": "park",
    "park": "park",
    "national_park": "park",
    "dog_park": "park",
    "skate_park": "park",
    "playground": "park",
    "recreational_trail_or_path": "park",
    "elementary_school": "school",
    "high_school": "school",
    "middle_school": "school",
    "college_university": "school",
    "christian_place_of_worship": "place",
    "muslim_place_of_worship": "place",
    "jewish_place_of_worship": "place",
    "buddhist_place_of_worship": "place",
    "hindu_place_of_worship": "place",
    "place_of_worship": "place",
    "cemetery": "park",
    "bridge": "place",
    "auto_dealer": None,
    "vehicle_dealer": None,
}
GROUND = {
    "park": "park",
    "dog_park": "park",
    "nature_reserve": "park",
    "golf_course": "park",
    "garden": "park",
    "cemetery": "park",
    "recreation_ground": "park",
    "school": "school",
    "college": "school",
    "university": "school",
    "hospital": "place",
}
AREAS = {"city": 5, "macrohood": 4, "town": 4, "neighborhood": 3, "village": 3, "hamlet": 2, "microhood": 2}
ORDER = ["area", "landmark", "mall", "station", "sight", "park", "school", "place", "shop", "food", "hotel", "street"]
SURE = 0.6
LAND = 32700
CELL = 400
LONG = 60
MALL = 20000
ANY = 1e9
WRONG = {"Ottawa - Rideau Centre", "Koodo Rideau Shopping Centre", "Lansdowne Park - Aberdeen Pavilion"}
NOTE = re.compile(r"\s*\([^()]*(\d| i Kanada)[^()]*\)?$")
SHUT = re.compile(r"\b(closed|ferm[ée]e?)\b", re.I)
INDOORS = {"footway", "steps"}
COMPANY = re.compile(r"[ ,]+(inc|ltd|lt[ée]e|corp|llc|limited|enrg|pvt|co)\.?$", re.I)
NUMBERED = re.compile(
    r"^\d{5,}\b|^gate \d|^[\d-]+ [\w .'-]+? (st|street|ave|avenue|rd|road|dr|drive|blvd|boulevard|trail)\b\.?,?( (east|west|north|south|e|w|n|s))?[ .,]*(- apartments|private strip)?$",
    re.I,
)
TAIL = re.compile(r"_\d+$|\s*(!!+| !|[,;:|/-])$")
SMALL = {"OF", "THE", "DE", "DU", "LA", "LE", "LES", "DES", "AND", "ET", "AU", "AUX", "EN", "ON", "A"}
NICK = {"tim hortons": "Tims; Timmies", "mcdonald s": "McDo; Mickey D's"}
PLAIN = re.compile(r"\b(shopping|centre|center|mall|centre commercial|the|cf|ottawa)\b")
COPY = re.compile(r"^(.{4,}) \d$")


def calm(s):
    w = s.split()
    if len(w) < 2 or not s.isupper():
        return s
    return " ".join(
        x.lower()
        if n and x in SMALL
        else x
        if len(x) < 4 and x not in SMALL or re.search(r"\d|\w\.\w", x)
        else "-".join(p[:1] + p[1:].lower() for p in x.split("-"))
        for n, x in enumerate(w)
    )


def shop_sign(s):
    parts = [p.strip() for p in re.split(r" [|/] ", s)]
    first = parts[0] if len(parts) > 1 and min(map(len, parts)) > 3 and not re.search(r"\d", parts[1]) else s
    while (t := TAIL.sub("", COMPANY.sub("", first)).strip()) != first and len(fold(t)) > 2:
        first = t
    return calm(first), [p for p in parts[1:]] if first != s else []


def fold(s):
    return re.sub(
        r"[^a-z0-9]+", " ", "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))
    ).strip()


def names(n):
    first = NOTE.sub("", n["primary"]).strip()
    first = dict(n.get("common") or []).get("en", first) if " / " in first else first
    rest = (
        [n["primary"].strip()] * (" / " in n["primary"])
        + [v for _, v in (n.get("common") or [])]
        + [r["value"] for r in (n.get("rules") or []) if r.get("value")]
        + [p.strip() for p in first.split(" / ") if " / " in first]
    )
    seen = {fold(first)}
    out = []
    for v in rest:
        if fold(v) and fold(v) not in seen:
            seen.add(fold(v))
            out.append(v)
    return first, "; ".join(out)


def clusters(cells):
    left = set(cells)
    out = []
    while left:
        todo = [left.pop()]
        one = set(todo)
        while todo:
            i, j = todo.pop()
            for c in ((i + a, j + b) for a in (-1, 0, 1) for b in (-1, 0, 1)):
                if c in left:
                    left.remove(c)
                    one.add(c)
                    todo.append(c)
        out.append(one)
    return out


def build():
    import numpy as np
    import shapely

    from land import MX, MY, to

    def local(g):
        return shapely.transform(g, lambda c: np.stack(to.transform(c[:, 0], c[:, 1]), 1) - [MX, MY])

    def rows(kind):
        t = table(kind)
        return zip(
            local(shapely.from_wkb(t.column("geometry").to_numpy(zero_copy_only=False))),
            t.drop(["geometry"]).to_pylist(),
        )

    out = []
    taken = collections.defaultdict(list)
    malls = set()
    divided = sorted(rows("division"), key=lambda r: -AREAS.get(r[1]["class"] or r[1]["subtype"], 0))

    def add(kind, name, also, x, y, weight, near=300):
        k = fold(name)
        if not k or len(name) > LONG or name in WRONG or SHUT.search(name):
            return
        for q in taken[k]:
            if (
                q[2] == kind
                or {q[2], kind} <= {"mall", "shop", "place", "sight"}
                or {q[2], kind} <= {"park", "sight", "place"}
                or {q[2], kind} <= {"school", "place"}
                or {q[2], kind} == {"park", "shop"}
            ):
                if abs(q[3] - x) < near and abs(q[4] - y) < near:
                    return
        if kind == "mall":
            base = " ".join(PLAIN.sub(" ", k).split())
            if base and base in malls:
                return
            malls.add(base)
        if (
            kind == "park"
            and (m := COPY.match(k))
            and any(
                n.startswith(m[1]) and any(abs(q[3] - x) < 600 and abs(q[4] - y) < 600 for q in rs)
                for n, rs in list(taken.items())
            )
        ):
            return
        r = [name, "; ".join(filter(None, [also, NICK.get(k)])), kind, round(x), round(y), weight]
        taken[k].append(r)
        out.append(r)

    for g, d in divided:
        w = AREAS.get(d["class"] or d["subtype"], 2 if d["subtype"] == "locality" else 0)
        if w:
            add("area", *names(d["names"]), g.x, g.y, w, ANY)
    for g, d in rows("infrastructure"):
        c = g.centroid
        if d["class"] in ("railway_station", "bus_station"):
            add("station", *names(d["names"]), c.x, c.y, 3, 500)
        elif d["class"] == "airport":
            add("place", *names(d["names"]), c.x, c.y, 2, 1500)
    land = list(rows("land_use"))
    for g, d in land:
        k = GROUND.get(d["class"]) or (
            "mall" if d["class"] == "retail" and g.area > MALL else "shop" if d["class"] == "retail" else None
        )
        if k:
            p = g.representative_point()
            add(k, *names(d["names"]), p.x, p.y, 3 if k == "mall" else 1, ANY if k == "mall" else 500)
    places = sorted(rows("place"), key=lambda r: -r[1]["confidence"])
    for g, d in places:
        top = ((d["taxonomy"] or {}).get("hierarchy") or [None])[0]
        k = KIND.get(d["basic_category"], GROUP.get(top))
        if k and d["confidence"] >= SURE and d["operating_status"] not in ("permanently_closed", "temporarily_closed"):
            whole, also = names(d["names"])
            name, rest = shop_sign(whole)
            if NUMBERED.search(name):
                continue
            add(
                k,
                name,
                "; ".join(filter(None, [also, *rest])),
                g.x,
                g.y,
                2 if k == "mall" else 1 if k in ("sight", "park", "school", "place") else 0,
                ANY if k == "mall" else 300,
            )
    ways = collections.defaultdict(list)
    also = {}
    for g, d in rows("segment"):
        if d["subtype"] == "road" and d["class"] not in INDOORS:
            n, a = names(d["names"])
            ways[n].append(g)
            also.setdefault(n, a)
    lines = []
    for n, gs in ways.items():
        at = collections.defaultdict(list)
        for g in gs:
            for x, y in g.coords:
                at[int(x // CELL), int(y // CELL)].append(g)
        for one in clusters(at):
            m = shapely.line_merge(
                shapely.union_all([g for g in {id(g): g for c in one for g in at[c]}.values()])
            ).simplify(12)
            parts = sorted(getattr(m, "geoms", [m]), key=lambda p: -p.length)
            long = sum(p.length for p in parts)
            if long < 40:
                continue
            mid = parts[0].interpolate(0.5, normalized=True)
            lines.append(
                [
                    n,
                    also[n],
                    "street",
                    round(mid.x),
                    round(mid.y),
                    2 if long > 4000 else 1 if long > 1200 else 0,
                    [[round(v) for q in p.coords for v in q] for p in parts if p.length > 25 or p is parts[0]],
                ]
            )
    out = [r for r in out + lines if max(abs(r[3]), abs(r[4])) < LAND]
    out.sort(key=lambda r: (ORDER.index(r[2]), r[0]))
    return out


FRENCH = {
    "rue": "Rue",
    "ch.": "Chemin",
    "av.": "Avenue",
    "boul.": "Boulevard",
    "crois.": "Croissant",
    "imp.": "Impasse",
    "rte": "Route",
    "prom.": "Promenade",
    "mtée": "Montée",
}
BANKS = {
    "O": "Ouest",
    "E": "Est",
    "N": "Nord",
    "S": "Sud",
    "West": "Ouest",
    "East": "Est",
    "North": "Nord",
    "South": "Sud",
}


def written(s):
    w = s.split()
    if w[0] in FRENCH:
        w[0] = FRENCH[w[0]]
        w[-1] = BANKS.get(w[-1], w[-1])
    elif len(w) > 1 and w[-1] == "SIDERD":
        w[-1:] = ["Side", "Road"]
    elif len(w) > 1 and w[-1].isalpha() and w[-1].isupper() and len(w[-1]) > 2:
        w[-1] = "Highway" if w[-1] == "HWY" else w[-1].capitalize()
    return s[:1].upper() + s[1:] if w == s.split() else " ".join(w)


def homes():
    import numpy as np
    import shapely

    from addresses import tidy
    from land import MX, MY, to

    t = table("address")
    g = shapely.get_coordinates(shapely.from_wkb(t.column("geometry").to_numpy(zero_copy_only=False)))
    x, y = to.transform(g[:, 0], g[:, 1])
    per = collections.defaultdict(dict)
    for s, n, a, b in zip(
        t.column("street").to_pylist(),
        t.column("number").to_pylist(),
        np.round(x - MX).astype(int).tolist(),
        np.round(y - MY).astype(int).tolist(),
    ):
        if s and n and max(abs(a), abs(b)) < LAND:
            per[written(tidy(s))].setdefault((n.upper(), a // 200, b // 200), (a, b))
    out = []
    key = lambda n: (int(m[0]) if (m := re.match(r"\d+", n)) else 0, n)
    for s, d in sorted(per.items()):
        at = collections.defaultdict(list)
        for (n, _, _), (a, b) in d.items():
            at[a // CELL, b // CELL].append((n, a, b))
        for one in clusters(at):
            seen = {}
            [seen.setdefault(n, (a, b)) for c in sorted(one) for n, a, b in at[c]]
            row = []
            px = py = 0
            for n in sorted(seen, key=key):
                a, b = seen[n]
                row += [n, a - px, b - py]
                px, py = a, b
            out.append([s, row])
    return out


if __name__ == "__main__":
    import gzip

    at = HERE / "page/models"
    v = sys.argv[1]
    for name, make in (("names", build), ("homes", homes)):
        if name not in (sys.argv[2:] or ["names", "homes"]):
            continue
        f = at / f"finds-{name}-{v}.json"
        if f.exists():
            sys.exit(f"{f} is there already; give a new number")
        made = make()
        d = json.dumps(made, ensure_ascii=False, separators=(",", ":")).encode()
        f.write_bytes(d)
        print(name, len(made), len(d) // 1000, "KB,", len(gzip.compress(d)) // 1000, "KB packed")
        print(collections.Counter(r[2] for r in made) if name == "names" else sum(len(r[1]) // 3 for r in made))
