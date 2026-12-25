"""Writes laid.json: where the pieces and people of every event stand on the real street. python lay.py <folder of the models' kit> <address of the city's data>. Pieces move along the street until they are clear of walls, trees, lamps, benches and works of art; one that finds no room is named and left out."""
import base64, json, math, pathlib, sys, urllib.request
import numpy as np

HOME, CELL = pathlib.Path(__file__).parent, 128
kit, city = pathlib.Path(sys.argv[1]), sys.argv[2]
models = json.loads((HOME.parent / "placed/models.json").read_text())
stock = json.loads((kit / "furniture-5.json").read_text())
floats = lambda s: np.frombuffer(base64.b64decode(s), np.float32)
ROOM = {"stall": 2.3, "table_fire": 1.9, "lit_gate": 0, "lit_star": 1.6, "lit_balls": 2.3, "lit_tree": 2.2}
WIDE = {"bench": 0.9, "bench_low": 0.9, "seat_back": 0.9, "picnic": 1.2, "patio": 1.5, "patio_shade": 1.8, "planter": 0.8, "planter_fir": 0.8, "fountain": 2.5, "table_long": 1.6, "table_shade": 1.6, "muskoka": 0.9, "hammock": 1.8, "shelter": 2.2}
LIGHT = {"stall": (7, 0.55), "lit_gate": (11, 0.6), "lit_star": (12, 0.8), "lit_balls": (11, 0.7), "lit_tree": (15, 0.75)}
LENGTHS = sorted(int(k[7:]) for k in models if k.startswith("lights_"))
sort = lambda model: model.split("_")[0] if model.startswith("stall") else model


def crowd(model, rng):
    """People around a piece: out in front, to its left, which way they face from it in degrees, what they do."""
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
    walls, posts = [], [(*back(x, y), r) for x, y, r in event["free"]]
    for i, j in cells:
        d = json.load(urllib.request.urlopen(f"{city}/tile/{i}/{j}"))
        walls += [(*back(w[0], w[1]), *back(w[2], w[3])) for w in floats(d["walls"]).reshape(-1, 8) if w[4] < 4 and w[5] > 3]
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

    pieces, people, lights = [], [], []
    for a, b, power in event["carpets"]:
        x, y = out((a + b) / 2, 0)
        lights.append([round(x, 2), round(y, 2), round(way, 4), round(b - a, 1), event["half"] * 2 + 1, power])
    for piece in event["pieces"]:
        model = piece["model"]
        if model == "lights":
            for k, s in enumerate(np.arange(piece["from"], piece["to"], piece["every"])):
                lean = math.radians(piece["tilt"]) * (1 if k % 2 else -1)
                left, right = hits(s + math.tan(lean) * 8, 0, 1), hits(s - math.tan(lean) * 8, 0, -1)
                span = (left + right) / math.cos(lean)
                fit = [n for n in LENGTHS if span - 1.3 < n <= span + 0.3]
                if not fit:
                    print(event["id"], "no lights at", s, "the street is", round(span, 1), "wide")
                    continue
                x, y = out(s, (left - right) / 2)
                pieces.append([f"lights_{fit[-1]}", round(x, 2), round(y, 2), round(way + lean, 4), [round(span / fit[-1], 3), 1, 1]])
            continue
        s0, t0 = piece["at"]
        room = ROOM[sort(model)]
        moves = sorted(((ds, dt) for ds in np.arange(-12, 12.1, 0.5) for dt in np.arange(-3, 3.1, 0.5)), key=lambda m: math.hypot(m[0], 2 * m[1]))
        if model == "lit_gate":
            found = next(((s0 + ds, t0 + dt) for ds, dt in moves if all(clear(s0 + ds + a, t0 + dt + b, 0.2) for a in (-3, -1.5, 0, 1.5, 3) for b in (-2, 2)) and all(clear(s0 + ds + a, t0 + dt, 0.6) for a in (-3, 0, 3))), None)
        else:
            found = next(((s0 + ds, t0 + dt) for ds, dt in moves if clear(s0 + ds, t0 + dt, room)), None)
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
        for ahead, left, turn, does in crowd(model, rng):
            px, py = x + math.cos(face) * ahead - math.sin(face) * left, y + math.sin(face) * ahead + math.cos(face) * left
            ps, pt = back(px, py)
            if does == "sit" or ahead < 0 or all(math.hypot(ps - a, pt - b) > q + 0.25 for a, b, q in posts if (a, b) != (s, t)):
                people.append([round(px, 2), round(py, 2), round(face + math.radians(turn), 3), does])
    return {"pieces": pieces, "people": people, "lights": lights}


events = json.loads((HOME / "events.json").read_text())
made = {e["id"]: laid(e) for e in events}
line = lambda rows: "[\n      " + ",\n      ".join(json.dumps(r) for r in rows) + "\n    ]"
(HOME / "laid.json").write_text("{\n  " + ",\n  ".join(f'"{k}": {{\n    ' + ",\n    ".join(f'"{n}": {line(v)}' for n, v in e.items()) + "\n  }" for k, e in made.items()) + "\n}\n")
for k, e in made.items():
    print(k, {n: len(v) for n, v in e.items()})
