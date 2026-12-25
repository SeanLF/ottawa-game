"""Writes laid.json: where the pieces and people of every event stand on the real street. python lay.py <folder of the models' kit> <address of the city's data>. Pieces move along the street until they are clear of walls, fences, trees, lamps, benches and works of art, and flower beds also of the paths; one that finds no room is named and left out."""
import base64, io, json, math, pathlib, sys, urllib.request
import numpy as np
from PIL import Image

HOME, CELL = pathlib.Path(__file__).parent, 128
kit, city = pathlib.Path(sys.argv[1]), sys.argv[2]
models = json.loads((HOME.parent / "placed/models.json").read_text())
stock = json.loads((kit / "furniture-5.json").read_text())
fences = json.loads((kit / "fences-1.json").read_text())["rows"]
floats = lambda s: np.frombuffer(base64.b64decode(s), np.float32)
ROOM = {"stall": 2.3, "ribs": 3.0, "table_feast": 1.35, "stage": 7.4, "tulips": 2.9, "ice_gate": 2.7, "ice_leaf": 1.5, "ice_bear": 1.9, "ice_tower": 2.0, "stall_blooms": 2.3, "chair_cedar": 0.6, "table_fire": 1.9, "lit_gate": 0, "lit_star": 1.6, "lit_balls": 2.3, "lit_tree": 2.2}
WIDE = {"bench": 0.9, "bench_low": 0.9, "seat_back": 0.9, "picnic": 1.2, "patio": 1.5, "patio_shade": 1.8, "planter": 0.8, "planter_fir": 0.8, "fountain": 2.5, "table_long": 1.6, "table_shade": 1.6, "muskoka": 0.9, "hammock": 1.8, "shelter": 2.2}
LIGHT = {"ice_gate": (8, 0.4), "ice_leaf": (7, 0.45), "ice_bear": (8, 0.45), "ice_tower": (9, 0.5), "stall": (7, 0.55), "lit_gate": (11, 0.6), "lit_star": (12, 0.8), "lit_balls": (11, 0.7), "lit_tree": (15, 0.75)}
LENGTHS = {n: sorted(int(k.rsplit("_", 1)[1]) for k in models if k.startswith(n + "_")) for n in ("lights", "bunting")}
sort = lambda model: model.split("_")[0] if model.startswith(("stall", "ribs", "stage", "tulips")) else model


def crowd(model, rng):
    """People around a piece: out in front, to its left, which way they face from it in degrees, what they do; on a stage also how high they stand and how much they sway."""
    if model.startswith("stage"):
        return [(-2.05, 0.2, 0, "sit", 0.9, 0.12), (-0.95, -2.45, 0, "stand", 0.9, 0.16), (-0.9, 1.87, 90, "sit", 0.9, 0.08), (1.3, 0, 0, "talk", 0.9, 0.22), (0.95, -1.45, 0, "stand", 0.9, 0.2), (0.95, 1.55, 0, "stand", 0.9, 0.18)]
    if model.startswith("tulips"):
        return [(side * rng.uniform(1.7, 2.3), rng.uniform(-2.6, 2.6), 180 if side > 0 else 0, str(rng.choice(["phone", "stand", "hear", "talk"]))) for side in (1, -1) if rng.random() < 0.45]
    if model == "ice_gate":
        return [(4.6, 0.7, 180, "phone")]
    if model == "chair_cedar":
        return [(0, 0, 0, "sit")] if rng.random() < 0.8 else []
    if model.startswith("ribs"):
        line = [(2.5 + 0.8 * k, -0.9 + rng.uniform(-0.15, 0.15) + 0.12 * k, 180, "talk" if k == 0 else "hear" if k % 3 else "phone") for k in range(rng.integers(2, 6))]
        return [(0.55, -0.9, 0, "talk"), (-0.95, 0.9, 0, "stand"), *line]
    if model == "table_feast":
        return [(side * 0.7, along, 180 if side > 0 else 0, "sit") for side in (1, -1) for along in (-0.55, 0.05, 0.6) if rng.random() < 0.62]
    if model.startswith("stall"):
        line = [(1.35 + 0.85 * k, rng.uniform(-0.5, 0.5), 180, "talk" if k == 0 else "hear") for k in range(rng.integers(1, 5))]
        return [(-1.3, rng.uniform(-0.8, 0.8), 0, "talk"), *line]
    if model == "table_fire":
        return [(1.2 * math.cos(a), 1.2 * math.sin(a), math.degrees(a) + 180, "sit") for a in (0, 2.09, -2.09) if rng.random() < 0.75]
    if model == "lit_gate":
        return [(6.2, -0.4, 180, "phone"), (-1.0, 0.45, 95, "talk"), (-1.0, -0.45, -95, "hear")]
    far, out = ROOM[model] + 1.1, []
    for k in range(rng.integers(3, 6)):
        a = k * 1.25 + rng.uniform(-0.3, 0.3)
        out.append((far * math.cos(a), far * math.sin(a), math.degrees(a) + 180, ("stand", "phone", "hear", "talk", "stand")[k]))
    return out


def laid(event):
    (ax, ay), (bx, by) = event["line"]
    long = math.hypot(bx - ax, by - ay)
    ux, uy = (bx - ax) / long, (by - ay) / long
    vx, vy = -uy, ux
    out = lambda s, t: (ax + ux * s + vx * t, ay + uy * s + vy * t)
    back = lambda x, y: ((x - ax) * ux + (y - ay) * uy, (x - ax) * vx + (y - ay) * vy)
    cells = {(math.floor(x / CELL), math.floor(y / CELL)) for s in np.arange(-40, long + 40, 20) for t in (-30, 0, 30) for x, y in [out(s, t)]}
    walls, paved, posts = [], {}, [(*back(x, y), r) for x, y, r in event["free"]]
    for i, j in cells:
        d = json.load(urllib.request.urlopen(f"{city}/tile/{i}/{j}"))
        walls += [(*back(w[0], w[1]), *back(w[2], w[3])) for w in floats(d["walls"]).reshape(-1, 8) if w[4] < 4 and w[5] > 3]
        paved[i, j] = np.array(Image.open(io.BytesIO(base64.b64decode(d["mask"].split(",")[1]))).convert("RGB")).max(2) > 128
        for _, _, _, *cm in fences.get(f"{i},{j}", []):
            at = np.cumsum(np.array(cm).reshape(-1, 2), 0) / 100 + (i * CELL, j * CELL)
            for a, b in zip(at, at[1:]):
                posts += [(*back(*(a + (b - a) * u)), 0.3) for u in np.linspace(0, 1, max(2, math.ceil(math.dist(a, b))))]
        posts += [(*back(t[0], t[1]), 0.7) for t in floats(d["trees"]).reshape(-1, 6)]
        posts += [(*back(r[1], r[2]), WIDE.get(stock["kinds"][r[0]]["name"], 0.45)) for r in stock["rows"].get(f"{i},{j}", [])]
    way, rng = math.atan2(uy, ux), np.random.default_rng(162)

    def hits(s, t, dt):
        """How far a wall is from a point of the axis, straight across."""
        best = math.inf
        for s0, t0, s1, t1 in walls:
            if (s0 - s) * (s1 - s) <= 0 and abs(s1 - s0) > 1e-6:
                at = t0 + (t1 - t0) * (s - s0) / (s1 - s0) - t
                if at * dt > 0:
                    best = min(best, abs(at))
        return best

    def clear(s, t, r):
        near = min((math.hypot(s - max(min(s0, s1), min(max(s0, s1), s)), t - (t0 + t1) / 2) for s0, t0, s1, t1 in walls if min(s0, s1) - 9 < s < max(s0, s1) + 9 and abs(t1 - t0) < 3), default=9)
        return near > r + 0.9 and all(math.hypot(s - a, t - b) > r + q for a, b, q in posts)

    def green(s, t):
        for a in (-3.2, -1.6, 0, 1.6, 3.2):
            for b in (-1.4, 0, 1.4):
                x, y = out(s + a, t + b)
                here = paved[math.floor(x / CELL), math.floor(y / CELL)]
                if here[int(y / CELL % 1 * len(here)), int(x / CELL % 1 * len(here))]:
                    return False
        return True

    pieces, people, lights = [], [], []
    for a, b, power in event["carpets"]:
        x, y = out((a + b) / 2, 0)
        lights.append([round(x, 2), round(y, 2), round(way, 4), round(b - a, 1), event["half"] * 2 + 1, power])
    for piece in event["pieces"]:
        model = piece.get("model")
        if model in LENGTHS:
            for k, s in enumerate(np.arange(piece["from"], piece["to"], piece["every"])):
                lean = math.radians(piece["tilt"]) * (1 if k % 2 else -1)
                left, right = hits(s + math.tan(lean) * 8, 0, 1), hits(s - math.tan(lean) * 8, 0, -1)
                span = (left + right) / math.cos(lean)
                fit = [n for n in LENGTHS[model] if span - 1.3 < n <= span + 0.3]
                if not fit:
                    print(event["id"], f"no {model} at", s, "the street is", round(span, 1), "wide")
                    continue
                x, y = out(s, (left - right) / 2)
                pieces.append([f"{model}_{fit[-1]}", round(x, 2), round(y, 2), round(way + lean, 4), [round(span / fit[-1], 3), 1, 1]])
            continue
        if "crowd" in piece:
            for _ in range(piece["crowd"]):
                s, t = rng.uniform(*piece["between"]), rng.uniform(-piece["half"], piece["half"])
                if clear(s, t, 0.35):
                    posts.append((s, t, 0.35))
                    people.append([*(round(v, 2) for v in out(s, t)), round(way + math.pi + rng.uniform(-0.25, 0.25), 3), str(rng.choice(["stand", "stand", "hear", "talk", "phone"])), 0, round(rng.uniform(0.03, 0.12), 2)])
            continue
        if "rows" in piece:
            for s in piece["rows"]:
                for k in range(piece["seats"]):
                    t = (k - (piece["seats"] - 1) / 2) * piece["every"]
                    t += 0.6 * (1 if t > 0 else -1)
                    if clear(s + abs(t) * -0.12, t, ROOM[model] - 0.25):
                        x, y = out(s - abs(t) * 0.12, t)
                        face = way + math.radians(piece["face"]) + math.radians(2.2 * t)
                        posts.append((s - abs(t) * 0.12, t, 0.5))
                        pieces.append([model, round(x, 2), round(y, 2), round(face, 4), 1])
                        people += [[round(x, 2), round(y, 2), round(face, 3), does] for *_, does in crowd(model, rng)]
            continue
        s0, t0 = piece["at"]
        room = ROOM[sort(model)]
        moves = sorted(((ds, dt) for ds in np.arange(-12, 12.1, 0.5) for dt in np.arange(-3, 3.1, 0.5)), key=lambda m: math.hypot(m[0], 2 * m[1]))
        if model == "lit_gate":
            found = next(((s0 + ds, t0 + dt) for ds, dt in moves if all(clear(s0 + ds + a, t0 + dt + b, 0.2) for a in (-3, -1.5, 0, 1.5, 3) for b in (-2, 2)) and all(clear(s0 + ds + a, t0 + dt, 0.6) for a in (-3, 0, 3))), None)
        else:
            found = next(((s0 + ds, t0 + dt) for ds, dt in moves if clear(s0 + ds, t0 + dt, room) and (sort(model) != "tulips" or green(s0 + ds, t0 + dt))), None)
        if not found:
            print(event["id"], "no room for", model, piece["at"])
            continue
        s, t = found
        posts += [(s + a, t + b, 0.3) for a in (-3, -1.5, 0, 1.5, 3) for b in (-2, 2)] if model == "lit_gate" else [(s, t, room)]
        face = way + math.radians(piece["face"])
        x, y = out(s, t)
        pieces.append([model, round(x, 2), round(y, 2), round(face, 4), 1])
        if sort(model) in LIGHT:
            size, power = LIGHT[sort(model)]
            lights.append([round(x, 2), round(y, 2), round(face, 4), size, size, power])
        for ahead, left, turn, does, *more in crowd(model, rng):
            px, py = x + math.cos(face) * ahead - math.sin(face) * left, y + math.sin(face) * ahead + math.cos(face) * left
            ps, pt = back(px, py)
            if more or does == "sit" or ahead < 0 or all(math.hypot(ps - a, pt - b) > q + 0.25 for a, b, q in posts if (a, b) != (s, t)):
                people.append([round(px, 2), round(py, 2), round(face + math.radians(turn), 3), does, *more])
    return {"pieces": pieces, "people": people, "lights": lights}


events = json.loads((HOME / "events.json").read_text())
made = {e["id"]: laid(e) for e in events}
line = lambda rows: "[\n      " + ",\n      ".join(json.dumps(r) for r in rows) + "\n    ]"
(HOME / "laid.json").write_text("{\n  " + ",\n  ".join(f'"{k}": {{\n    ' + ",\n    ".join(f'"{n}": {line(v)}' for n, v in e.items()) + "\n  }" for k, e in made.items()) + "\n}\n")
for k, e in made.items():
    print(k, {n: len(v) for n, v in e.items()})
