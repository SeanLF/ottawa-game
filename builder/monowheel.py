import json

import numpy as np
from folk import AX, PAGE, P, matrix, whole
from me import WHO, about, chain

NAME, LEANS, RUSHES, MOST, FPS = "me-monowheel", 7, 3, 16, 24
APART, HIPS, FLESH = 27.0, 70.0, {"head": 13.0, "pelvis": 12.0, "spine_04": 13.0, "spine_02": 12.0}
KEYS = {  # seconds: pitch, yaw, tuck, arms, stoop, hop (cm)
    0.00: (0, 0, 0.18, 35, 8, 18),
    0.16: (34, -30, 0.22, 95, 14, 26),
    0.34: (88, -78, 0.45, 125, 30, 34),
    0.52: (150, -90, 0.9, 70, 46, 4),
    1.00: (400, -90, 1.0, 55, 50, 0),
    1.45: (628, -90, 1.0, 55, 50, 0),
    1.80: (712, -90, 0.95, 40, 48, 0),
    2.05: (722, -90, 0.8, 30, 44, 0),
    2.45: (724, -90, 0.42, 15, 34, 0),
    2.75: (720, -88, 0.08, 6, 10, 0),
    3.00: (720, -40, 0.1, 18, 6, 6),
    3.30: (720, 0, 0.18, 30, 8, 18),
}


def skeleton():
    b = json.loads((P / "bound" / f"{WHO}.json").read_text())
    names, parents = b["bones"], b["parents"]
    kept = [
        n
        for n in names
        if not any(
            w in n for w in ("thumb", "index", "middle", "ring", "pinky", "metacarpal", "twist", "eye", "jaw", "ball")
        )
        and n != "root"
    ]
    place = np.array([p[:3] for p in b["poses"]], float)
    turn = matrix([p[3:7] for p in b["poses"]])
    rest = whole(parents, turn, place)
    c = json.loads((P / "clips" / "m_idle_neutral_02.json").read_text())
    hips = names.index("pelvis")
    T, R = place.copy(), turn.copy()
    T[hips] = np.array(c["hip"][0], float) * np.linalg.norm(place[hips]) / c["tall"]
    for bone, q in c["turns"].items():
        if bone in names:
            R[names.index(bone)] = matrix(q[0])
    return names, parents, kept, rest, whole(parents, R, T)


class Body:
    def __init__(self, names, parents, rest, start):
        self.at, self.rr, self.rt, self.r, self.t = names.index, *rest, start[0].copy(), start[1].copy()
        self.under = {
            n: [k for k in range(len(names)) if k == names.index(n) or names.index(n) in chain(parents, k)]
            for n in names
        }

    def spot(self, bone):
        return self.t[self.at(bone)]

    def spin(self, bone, m):
        mine, pivot = self.under[bone], self.spot(bone).copy()
        self.r[mine] = m @ self.r[mine]
        self.t[mine] = (self.t[mine] - pivot) @ m.T + pivot

    def aim(self, bone, child, way):
        a, b = self.spot(child) - self.spot(bone), np.asarray(way, float)
        a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
        v, c = np.cross(a, b), a @ b
        x = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        self.spin(bone, np.eye(3) + x + x @ x / (1 + c))

    def all(self, m, pivot):
        self.r = m @ self.r
        self.t = (self.t - pivot) @ m.T + pivot

    def leg(self, side, ankle, pole, flat):
        thigh, calf, foot = f"thigh_{side}", f"calf_{side}", f"foot_{side}"
        hip = self.spot(thigh).copy()
        a, b = (
            np.linalg.norm(self.rt[self.at(calf)] - self.rt[self.at(thigh)]),
            np.linalg.norm(self.rt[self.at(foot)] - self.rt[self.at(calf)]),
        )
        way = ankle - hip
        far = min(np.linalg.norm(way), (a + b) * 0.999)
        way /= np.linalg.norm(way)
        along = (a * a - b * b + far * far) / (2 * far)
        pole = np.array(pole, float)
        pole -= way * (pole @ way)
        pole /= np.linalg.norm(pole)
        knee = hip + way * along + pole * np.sqrt(max(0, a * a - along * along))
        self.aim(thigh, calf, knee - hip)
        self.aim(calf, foot, ankle - knee)
        mine = self.under[foot]
        self.r[mine] = flat @ self.rr[mine]
        self.t[mine] = (self.rt[mine] - self.rt[self.at(foot)]) @ flat.T + self.spot(foot).copy()


def riding(body, lean, rush):
    b = body()
    b.spin("pelvis", about("y", 7 * rush) @ about("x", -9 - 0.7 * lean))
    b.spin("spine_01", about("y", 3 * rush) @ about("x", -8 - 0.4 * lean))
    for bone, yaw in (("spine_02", 8), ("spine_03", 8), ("spine_04", 8), ("neck_01", 15), ("head", 28)):
        b.spin(bone, about("z", -yaw))
    b.t += np.array([5 * rush, -9 + np.tan(np.radians(lean)) * 52, HIPS]) - (b.spot("thigh_l") + b.spot("thigh_r")) / 2
    for side, sign in (("l", 1), ("r", -1)):
        b.spin(f"upperarm_{side}", about("y", -(40 + 26 * max(0.0, -lean * sign, abs(lean) - 6) / MOST) * sign))
        b.spin(f"lowerarm_{side}", about("x", 24))
        b.leg(
            side,
            np.array([APART * sign, -5.0, b.rt[b.at(f"foot_{side}")][2]]),
            [0.7 * sign, 1.0, 0.1],
            about("z", -14 if side == "l" else 8),
        )
    return b


def falling(body, pitch, yaw, tuck, arms, stoop, hop):
    b = body()
    for bone, share in (
        ("pelvis", 0.1),
        ("spine_01", 0.2),
        ("spine_02", 0.2),
        ("spine_03", 0.2),
        ("neck_01", 0.2),
        ("head", 0.3),
    ):
        b.spin(bone, about("x", -stoop * share * 1.6))
    for side, sign in (("l", 1), ("r", -1)):
        b.spin(f"upperarm_{side}", about("y", -14 * sign) @ about("x", arms - stoop * 0.6))
        b.spin(f"lowerarm_{side}", about("x", 20 + 60 * tuck))
        for bone, way in (
            (f"thigh_{side}", [0.12 * sign, np.sin(2.15 * tuck), -np.cos(2.15 * tuck)]),
            (f"calf_{side}", [0.05 * sign, -np.sin(0.85 * tuck), -np.cos(0.85 * tuck)]),
        ):
            b.aim(bone, f"{'calf' if 'thigh' in bone else 'foot'}_{side}", way)
        mine, foot = b.under[f"foot_{side}"], f"foot_{side}"
        level = (
            about("x", -np.degrees(0.35 * tuck))
            if hop < 1 and pitch % 360 < 20 or pitch % 360 > 340
            else about("x", -np.degrees(0.85 * tuck))
        )
        b.r[mine] = level @ b.rr[mine]
        b.t[mine] = (b.rt[mine] - b.rt[b.at(foot)]) @ level.T + b.spot(foot).copy()
    hips = b.spot("pelvis").copy()
    middle = (hips + b.spot("spine_04")) / 2 * [0, 1, 1]
    b.all(about("y", pitch) @ about("z", yaw), middle)
    low = (
        min(
            b.t[k][2] - next((v for n, v in FLESH.items() if b.at(n) == k), 6.0)
            for k in range(len(b.t))
            if k != b.at("root")
        )
        if tuck > 0.3
        else min(b.spot("foot_l")[2] - b.rt[b.at("foot_l")][2], b.spot("foot_r")[2] - b.rt[b.at("foot_r")][2])
    )
    near = (b.spot("foot_l") + b.spot("foot_r")) / 2 * (1 - tuck) + b.spot("pelvis") * tuck
    b.t -= np.array([near[0], near[1], low - hop])
    return b


def eased(s):
    times = list(KEYS)
    k = max(0, min(len(times) - 2, next((i for i in range(len(times) - 1) if s <= times[i + 1]), len(times) - 2)))
    a, b = times[k], times[k + 1]
    own = [np.array(KEYS[t], float) for t in times]
    slope = lambda i: (
        np.zeros(6) if i in (0, len(times) - 1) else (own[i + 1] - own[i - 1]) / (times[i + 1] - times[i - 1])
    )
    h, u = b - a, (s - a) / (b - a)
    return (
        own[k] * (2 * u**3 - 3 * u**2 + 1)
        + slope(k) * h * (u**3 - 2 * u**2 + u)
        + own[k + 1] * (3 * u**2 - 2 * u**3)
        + slope(k + 1) * h * (u**3 - u**2)
    )


def main():
    names, parents, kept, rest, start = skeleton()
    order = [names.index(k) for k in kept]
    body = lambda: Body(names, parents, rest, start)

    def cells(b):
        m = b.r @ np.swapaxes(rest[0], 1, 2)
        s = b.t - np.einsum("bij,bj->bi", m, rest[1])
        m = AX @ m @ AX.T
        s = s @ AX.T / 100
        return np.concatenate([m, s[:, :, None]], 2)[order]

    table = [
        cells(riding(body, lean, rush))
        for rush in np.linspace(-1, 1, RUSHES)
        for lean in np.linspace(-MOST, MOST, LEANS)
    ]
    long = max(KEYS)
    count = round(long * FPS) + 1
    fall = [cells(falling(body, *eased(min(long, k / FPS)))) for k in range(count)]
    out = PAGE / f"{NAME}.bones"
    out.write_bytes(np.array(table + fall, "<f2").reshape(len(table) + count, -1).tobytes())
    (PAGE / f"{NAME}.json").write_text(
        json.dumps(
            {
                "id": "me",
                "poses": NAME,
                "bones": len(kept),
                "frames": len(table) + count,
                "board": {"first": 0, "leans": LEANS, "rushes": RUSHES},
                "fall": [len(table), count, FPS, 0],
            }
        )
    )
    print(len(kept), "bones", len(table) + count, "frames", out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
