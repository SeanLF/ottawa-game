import json
import math
import pathlib
import re
from functools import cache

import numpy as np
import shapely
from shapely.ops import polygonize, unary_union

from land import CHUNK, PAD, heights, local, world

HERE = pathlib.Path(__file__).resolve().parent
MALL = 68588424
CORRIDORS = {0: 651371850, 1: 9075827, 2: 9075855}
GROUPS = {
    "clothes": "clothes shoes bag jewelry watches fashion_accessories leather boutique",
    "food": "fast_food restaurant cafe food_court ice_cream bar pub tea coffee chocolate confectionery bakery",
    "market": "supermarket convenience alcohol greengrocer deli health_food newsagent",
    "beauty": "cosmetics beauty hairdresser perfumery massage nails",
    "health": "optician pharmacy dentist doctors chemist clinic",
    "tech": "mobile_phone electronics telecommunication video_games computer",
    "home": "books gift toys variety_store houseware interior_decoration stationery art games frame",
    "sport": "sports fitness_centre outdoor bicycle",
    "big": "department_store",
    "service": "bank bureau_de_change travel_agency dry_cleaning police information post_office tailor atm tickets",
    "toilets": "toilets",
}
KIND = {k: g for g, names in GROUPS.items() for k in names.split()}


def ring(geometry):
    return local([(p["lon"], p["lat"]) for p in geometry])


def ground(x, y):
    return round(
        float(heights(math.floor(x / CHUNK), math.floor(y / CHUNK))[0][int(y % CHUNK) + PAD, int(x % CHUNK) + PAD]), 2
    )


def plain(shape):
    return [[round(x, 2), round(y, 2)] for x, y in shape.coords[: -1 if shape.is_ring else None]]


def shapes(shape):
    parts = [p for p in getattr(shape, "geoms", [shape]) if p.geom_type == "Polygon" and p.area > 0.5]
    return [{"outer": plain(p.exterior), "holes": [plain(h) for h in p.interiors]} for p in parts]


def kind(tags):
    for k in ("shop", "amenity", "leisure", "tourism", "healthcare", "office"):
        if tags.get(k) and tags[k] != "yes":
            return tags[k]
    return ""


def levels(tags):
    return [int(v) for v in re.findall(r"-?\d+", tags.get("level", ""))]


def corridor(thing):
    if thing["type"] == "way":
        return shapely.Polygon(ring(thing["geometry"]))
    lines = lambda role: [shapely.LineString(ring(m["geometry"])) for m in thing["members"] if m["role"] == role]
    return unary_union(list(polygonize(lines("outer")))).difference(unary_union(list(polygonize(lines("inner")))))


def edges(room, other, least=0.6):
    out, points = [], list(room.exterior.coords)
    near = other.buffer(0.2)
    for a, b in zip(points, points[1:]):
        part = shapely.LineString([a, b]).intersection(near)
        for p in getattr(part, "geoms", [part]):
            if p.geom_type == "LineString" and p.length > least:
                out.append(p)
    merged = []
    for p in out:
        (ax, ay), (bx, by) = p.coords[0], p.coords[-1]
        turn = math.atan2(by - ay, bx - ax)
        if (
            merged
            and math.dist(merged[-1][1], (ax, ay)) < 0.3
            and abs((merged[-1][2] - turn + math.pi) % (2 * math.pi) - math.pi) < 0.12
        ):
            merged[-1][1] = (bx, by)
        else:
            merged.append([(ax, ay), (bx, by), turn])
    return sorted(([a, b] for a, b, _ in merged), key=lambda e: -math.dist(*e))


def door(edge, wide):
    (ax, ay), (bx, by) = edge
    long = math.dist(*edge)
    half = min(wide, 0.8 * long) / 2 / long
    at = lambda t: [round(ax + (bx - ax) * t, 2), round(ay + (by - ay) * t, 2)]
    return {"a": at(0.5 - half), "b": at(0.5 + half), "width": round(2 * half * long, 2)}


def strip(line, wide):
    return plain(shapely.LineString(line).buffer(wide / 2, cap_style="flat").exterior)


@cache
def build():
    things = json.loads((HERE / "indoor/rideau.json").read_text())["elements"]
    by = {t["id"]: t for t in things}
    outline = (
        next(b[1] for b in world()[0] if b[0] == MALL)
        if any(b[0] == MALL for b in world()[0])
        else shapely.Polygon(ring(by[MALL]["geometry"]))
    )
    halls = {l: corridor(by[i]) for l, i in CORRIDORS.items()}
    street = lambda i: ground(*local([(by[i]["lon"], by[i]["lat"])])[0])
    low, high = float(np.median([street(i) for i in (6761632576, 1448993792, 4563968794)])), street(2689645095)
    floor = {l: round(low + (high - low) * l / 2, 2) for l in (0, 1, 2)}
    step = round((high - low) / 2, 2)
    nodes = [
        (shapely.Point(local([(t["lon"], t["lat"])])[0]), t["tags"])
        for t in things
        if t["type"] == "node" and t.get("tags", {}).get("name") and kind(t["tags"])
    ]
    rooms = {0: [], 1: [], 2: []}
    for t in things:
        tags = t.get("tags", {})
        if t["type"] != "way" or tags.get("indoor") != "room":
            continue
        level, shape = levels(tags)[0], shapely.Polygon(ring(t["geometry"])).simplify(0.02)
        shape = shapely.geometry.polygon.orient(shape)
        inside = [n for p, n in nodes if levels(n)[:1] == [level] and shape.contains(p)]
        said = tags | (inside[0] if inside and not tags.get("name") else {})
        name = said.get("name", "")
        part = re.search(r"\s*\((Upper|Lower) Level\)$", name)
        what = kind(said) or (kind({"amenity": said.get("disused:amenity", ""), "shop": said.get("disused:shop", "")}))
        empty = said.get("shop") == "vacant" or any(k.startswith("disused:") for k in said)
        group = "empty" if empty else KIND.get(what, "other" if what else "shop" if name else "back")
        fronts = edges(shape, halls[level])
        to = "corridor"
        if not fronts and group != "back":
            beside = [(o, q) for o, q in rooms[level] if shape.distance(q) < 0.2 and o["group"] != "back"]
            fronts, to = edges(shape, outline.exterior.buffer(1.0)), "street"
            if not fronts and beside:
                fronts, to = edges(shape, beside[0][1]), beside[0][0]["id"]
        wide = 1.0 if group in ("back", "toilets") else 2.0 if group in ("health", "service", "empty") else 3.2
        rooms[level].append(
            (
                {
                    "id": t["id"],
                    "name": name[: part.start()] if part else name,
                    "part": part[1].lower() if part else "",
                    "kind": what,
                    "group": group,
                    "poly": plain(shape.exterior),
                    "area": round(shape.area, 1),
                    "fronts": [[[round(v, 2) for v in p] for p in e] for e in fronts],
                    "door": door(fronts[0], wide) | {"to": to, "mapped": False} if fronts else None,
                },
                shape,
            )
        )
    known = {r["name"]: r for some in rooms.values() for r, _ in some if r["name"] and r["kind"]}
    for some in rooms.values():
        for r, _ in some:
            if r["name"] in known and not r["kind"]:
                r["kind"], r["group"] = known[r["name"]]["kind"], known[r["name"]]["group"]
    voids, moving_at = (
        {},
        [
            shapely.LineString(ring(t["geometry"])).centroid
            for t in things
            if "conveying" in t.get("tags", {}) and min(levels(t["tags"]) or [-1]) >= 0
        ],
    )
    for l in (1, 2):
        open_both = (
            halls[l]
            .intersection(halls[l - 1])
            .buffer(-3.2, join_style="mitre")
            .buffer(1.2)
            .intersection(halls[l].buffer(-2.4))
            .intersection(unary_union([p.buffer(13) for p in moving_at]))
        )
        voids[l] = [q for q in getattr(open_both, "geoms", [open_both]) if q.geom_type == "Polygon" and q.area > 30]
    walks = {}
    links, station = [], {"levels": {}, "links": []}
    for t in things:
        tags = t.get("tags", {})
        at = levels(tags)
        if tags.get("highway") == "elevator" and len(at) > 1:
            x, y = local([(t["lon"], t["lat"])])[0]
            entry = {
                "id": t["id"],
                "type": "lift",
                "levels": sorted(at),
                "at": [x, y],
                "box": [
                    [round(x + a, 2), round(y + b, 2)] for a, b in ((-1.1, -1.1), (1.1, -1.1), (1.1, 1.1), (-1.1, 1.1))
                ],
            }
            if min(at) >= 0:
                entry["reaches"] = [l for l in sorted(at) if halls[l].distance(shapely.Point(x, y)) < 1]
            (links if min(at) >= 0 else station["links"]).append(entry)
        elif tags.get("highway") == "steps" and len(at) == 2:
            line = ring(t["geometry"])
            moving = "conveying" in tags
            down = tags.get("incline") == "down" or not tags.get("incline") and at[0] > at[1]
            line = line[::-1] if down else line
            entry = {
                "id": t["id"],
                "type": "escalator" if moving else "stairs",
                "levels": sorted(at),
                "low": line[0],
                "high": line[-1],
                "line": line,
                "length": round(shapely.LineString(line).length, 1),
                "width": 1.6 if moving else 2.4,
                "sure": bool(tags.get("incline")),
                "runs": {"up": "up", "down": "down"}.get(tags.get("incline"), "") if moving else "",
            }
            entry["hole"] = strip(line, entry["width"] + 0.6)
            if min(at) >= 0:
                entry["needs"] = round(step / math.tan(math.radians(30)), 1)
            (links if min(at) >= 0 else station["links"]).append(entry)
        elif t["type"] == "way" and tags.get("highway") == "footway" and at:
            line = shapely.LineString(ring(t["geometry"]))
            for l in at:
                if l >= 0 and outline.buffer(3).intersects(line) or l < 0:
                    walks.setdefault(l, []).append([[round(a, 2), round(b, 2)] for a, b in line.coords])
        elif tags.get("railway") == "platform":
            station["levels"].setdefault(-3, []).append(
                {
                    "id": t["id"],
                    "poly": ring(t["geometry"])[:-1] if t["geometry"][0] == t["geometry"][-1] else ring(t["geometry"]),
                }
            )
    for e in links:
        if e["type"] == "escalator" and not e["sure"]:
            _low_hall, _high_hall = halls[e["levels"][0]], halls[e["levels"][1]]
            rival = [o for o in links if o is not e and o["type"] == "escalator" and o["levels"][1] == e["levels"][0]]
            if any(math.dist(e["high"], o["high"]) < 1 for o in rival):
                e["low"], e["high"], e["line"] = e["high"], e["low"], e["line"][::-1]
    entrances = []
    for t in things:
        tags = t.get("tags", {})
        if t["type"] != "node" or "entrance" not in tags:
            continue
        x, y = local([(t["lon"], t["lat"])])[0]
        spot = shapely.Point(x, y)
        if outline.distance(spot) > 4 and min(h.distance(spot) for h in halls.values()) > 4:
            continue
        said = " ".join(re.findall(r"level (\d)", tags.get("description", ""), re.I))
        at = (
            [l for l in levels(tags) if l in halls]
            or [int(v) for v in said.split()]
            or [min(halls, key=lambda l: (round(halls[l].distance(spot)), abs(floor[l] - ground(x, y))))]
        )
        level = min(at, key=lambda l: (round(halls[l].distance(spot)), l))
        z = ground(x, y)
        better = [l for l in halls if halls[l].distance(spot) < 1 and abs(floor[l] - z) < 1]
        moved = bool(better) and abs(floor[level] - z) > 2.5 and level not in better
        level = better[0] if moved else level
        far = halls[level].distance(spot)
        note = tags.get("description", "")
        entrances.append(
            {
                "id": t["id"],
                "at": [x, y],
                "level": level,
                "street": z,
                "floor": floor[level],
                "step": round(floor[level] - z, 2),
                "to": "station"
                if tags.get("railway")
                else "building"
                if re.search("parking|shaw", note, re.I)
                else "street",
                "name": tags.get("name", "") or note,
                "main": tags["entrance"] == "main",
                "hall": round(far, 1),
                "tagged": bool(levels(tags) or said) and not moved,
                "moved": moved,
            }
        )
    mall = {
        "own": MALL,
        "name": "Rideau Centre",
        "outline": shapes(outline),
        "floorHeight": step,
        "heights": "estimated: level 0 from three doors on Rideau Street, level 2 from the door on Mackenzie King Bridge, level 1 halfway",
        "levels": [
            {
                "level": l,
                "floor": floor[l],
                "ceiling": round(floor[l] + step - 0.6, 2),
                "corridors": shapes(halls[l]),
                "voids": [v | {"mapped": False} for q in voids.get(l, []) for v in shapes(q)],
                "rooms": [r for r, _ in rooms[l]],
                "walls": [
                    ring(t["geometry"])
                    for t in things
                    if t.get("tags", {}).get("indoor") == "wall" and levels(t["tags"]) == [l]
                ],
                "walks": walks.get(l, []),
            }
            for l in (0, 1, 2)
        ],
        "links": links,
        "entrances": entrances,
    }
    station |= {
        "name": "Rideau station",
        "levels": [
            {"level": l, "platforms": station["levels"].get(l, []), "walks": walks.get(l, [])} for l in (-1, -2, -3)
        ],
    }
    return mall, station, rooms, halls, outline


def others():
    things = [t for t in json.loads((HERE / "indoor/osm.json").read_text())["elements"] if t.get("tags")]
    foot = [(b[0], b[1]) for b in world()[0]]
    tree, out = shapely.STRtree([p for _, p in foot]), {}
    for t in things:
        tags = t["tags"]
        at = levels(tags)
        what = kind(tags)
        if (
            t["type"] == "relation"
            or tags.get("indoor") == "room"
            or not at
            or not (tags.get("name") and what or tags.get("indoor") in ("area", "corridor"))
        ):
            continue
        shape = (
            shapely.Point(local([(t["lon"], t["lat"])])[0])
            if t["type"] == "node"
            else shapely.Polygon(ring(t["geometry"]))
            if t["geometry"][0] == t["geometry"][-1]
            else None
        )
        if shape is None:
            continue
        hit = [i for i in tree.query(shape.centroid, predicate="within")]
        if not hit or foot[hit[0]][0] == MALL:
            continue
        x, y = shape.centroid.coords[0]
        entry = {
            "id": t["id"],
            "level": at[0],
            "name": tags.get("name", ""),
            "kind": what,
            "group": KIND.get(what, "other"),
            "at": [round(x, 2), round(y, 2)],
        }
        out.setdefault(foot[hit[0]][0], []).append(
            entry | ({"poly": plain(shape.exterior)} if shape.geom_type == "Polygon" else {})
        )
    return [
        {"own": o, "places": v}
        for o, v in sorted(out.items(), key=lambda e: -len(e[1]))
        if len(v) > 2 or any("poly" in p for p in v)
    ]


def checks():
    mall, station, rooms, halls, outline = build()
    out = {"levels": {}}
    for l, some in rooms.items():
        clash = [
            [a["name"] or a["id"], b["name"] or b["id"], round(p.intersection(q).area, 1)]
            for i, (a, p) in enumerate(some)
            for b, q in some[:i]
            if p.intersection(q).area > 0.3
        ]
        everything = unary_union([p for _, p in some] + [halls[l]])
        out["levels"][l] = {
            "rooms": len(some),
            "named": sum(bool(r["name"]) for r, _ in some),
            "overlaps": clash,
            "onCorridor": round(float(halls[l].intersection(unary_union([p for _, p in some])).area), 2),
            "offCorridor": [r["name"] or r["id"] for r, p in some if p.distance(halls[l]) > 0.2],
            "noDoor": [r["name"] or r["id"] for r, _ in some if not r["door"]],
            "outside": round(float(everything.difference(outline.buffer(0.5)).area)),
            "unmapped": round(float(outline.difference(everything).area)),
        }
    out["links"] = {k: sum(e["type"] == k for e in mall["links"]) for k in ("escalator", "stairs", "lift")}
    out["missing"] = [
        "door positions: none are mapped, every door is the middle of the longest edge on the corridor",
        "floor heights: estimated from street doors",
        "open voids between floors: none mapped, 'voids' are guessed where two halls lie above each other, 2.4 m inside the edge and within 13 m of an escalator, as in the 2025 photos",
        "escalators: drawn in the map as short lines, 'needs' is the length a 30 degree escalator takes",
        "fixed stairs inside the mall: none mapped",
        "ceiling heights and materials",
        "level 3 and the parking levels",
        "station walls: only walking lines and platforms are mapped",
    ]
    return out


@cache
def indoor():
    mall, station, *_ = build()
    look = {
        "source": "read from Commons photos of 2025 by Canmenwalker, CC BY 4.0, grow/indoor/photos, reference only",
        "floor": "#d3cbc1",
        "floorTile": 0.6,
        "ceiling": "#e6e3dd",
        "bulkhead": "#f1efea",
        "column": "#e9e4da",
        "rail": "clear glass, thin steel or dark handrail",
        "skylight": "steel grid with glass over the open courts",
        "lights": "small square downlights, in pairs",
        "foodCourt": {"floor": "black and white zigzag", "ceiling": "black, with white slats and a white rim"},
        "shopFronts": "dark frame, full glass, lit name above the door",
    }
    return json.dumps(
        {
            "credit": "OpenStreetMap contributors, ODbL",
            "look": look,
            "buildings": [mall],
            "station": station,
            "others": others(),
            "checks": checks(),
        },
        separators=(",", ":"),
        ensure_ascii=False,
    ).encode()


def draw():
    from PIL import Image, ImageDraw, ImageFont

    mall, station, *_ = build()
    tone = {
        "clothes": "#c9d7ea",
        "food": "#f3cfa6",
        "market": "#cfe3bd",
        "beauty": "#ecc9dc",
        "health": "#c5e4e0",
        "tech": "#d3cdea",
        "home": "#f1e3a9",
        "sport": "#b9dcc4",
        "big": "#dcc4b0",
        "service": "#d7d7c4",
        "toilets": "#b7cfe0",
        "empty": "#e9e6e1",
        "back": "#d2cfca",
        "shop": "#dde3ea",
        "other": "#dde3ea",
    }
    xy = np.array([p for s in mall["outline"] for p in s["outer"]])
    lo, hi, scale = xy.min(0) - 6, xy.max(0) + 6, 7.5
    size = ((hi - lo) * scale).astype(int)
    at = lambda p: (float((p[0] - lo[0]) * scale), float((hi[1] - p[1]) * scale))
    face = lambda n: ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", n)
    for level in mall["levels"]:
        im = Image.new("RGB", (int(size[0]), int(size[1]) + 60), "white")
        d = ImageDraw.Draw(im)
        for s in mall["outline"]:
            d.polygon([at(p) for p in s["outer"]], fill="#f4f2ee", outline="#8a857c")
        for s in level["corridors"]:
            d.polygon([at(p) for p in s["outer"]], fill="#fffdf6", outline="#6b665e")
            for h in s["holes"]:
                d.polygon([at(p) for p in h], fill="#f4f2ee", outline="#6b665e")
        for s in level["voids"]:
            d.polygon([at(p) for p in s["outer"]], fill="#e3eef5", outline="#7f9fb5")
        for r in level["rooms"]:
            d.polygon([at(p) for p in r["poly"]], fill=tone[r["group"]], outline="#6b665e")
        for r in level["rooms"]:
            if r["door"]:
                d.line([at(r["door"]["a"]), at(r["door"]["b"])], fill="#d1412c", width=4)
            c = shapely.Polygon(r["poly"]).representative_point()
            label, n = r["name"] or r["kind"].replace("_", " "), max(9, min(17, int(math.sqrt(r["area"]) * scale / 9)))
            x, y = at((c.x, c.y))
            if label:
                d.text((x, y), label[:22], fill="#222", font=face(n), anchor="mm")
        for e in mall["links"]:
            if level["level"] not in e["levels"]:
                continue
            if e["type"] == "lift":
                d.polygon([at(p) for p in e["box"]], fill="#2f6f4f")
            else:
                d.line([at(e["low"]), at(e["high"])], fill="#2f6f4f", width=9)
                d.text(
                    at(e["high"]), "up" if e["levels"][0] == level["level"] else "down", fill="#2f6f4f", font=face(13)
                )
        for e in mall["entrances"]:
            if e["level"] == level["level"]:
                x, y = at(e["at"])
                d.ellipse((x - 7, y - 7, x + 7, y + 7), fill="#1f58c7" if e["to"] == "street" else "#7a3fb0")
                d.text((x + 10, y - 7), f"{e['street']} m", fill="#1f58c7", font=face(13))
        d.text(
            (12, int(size[1]) + 8),
            f"Rideau Centre, level {level['level']}, floor {level['floor']} m. Red: door (guessed). Green: escalator or lift. Blue: way in from the street. Purple: from another building or the station. Pale blue: open to below (guessed).",
            fill="black",
            font=face(17),
        )
        d.text((12, int(size[1]) + 32), "Map data: OpenStreetMap contributors, ODbL", fill="#666", font=face(14))
        im.save(HERE / f"indoor/plan_{level['level']}.png")


if __name__ == "__main__":
    data = json.loads(indoor())
    print(len(indoor()) // 1000, "kB")
    print(json.dumps(data["checks"], indent=1, ensure_ascii=False))
    print([(e["type"], e["levels"], e["length"] if "length" in e else "") for e in data["buildings"][0]["links"]])
    for e in data["buildings"][0]["entrances"]:
        print(
            e["level"],
            e["to"],
            "street",
            e["street"],
            "step",
            e["step"],
            "hall",
            e["hall"],
            e["name"],
            "" if e["tagged"] else "(level guessed)",
        )
    print([(o["own"], len(o["places"]), [p["name"] for p in o["places"]][:5]) for o in data["others"]])
    draw()
