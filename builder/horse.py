import io
import json

import numpy as np
from folk import AX, PAGE
from horse_rig import AT, BONES, FRAMES, NAMES, UP, rig
from me import about
from monowheel import Body, skeleton
from PIL import Image, ImageDraw, ImageFilter

NAME, OUT = "horse", __import__("pathlib").Path(__file__).parent / "folk"
COUNT = {"stand": (48, 8), "walk": (24, 24), "trot": (24, 24), "gallop": (24, 24)}
GAITS = {  # metres a stride, share on the ground, when each hoof lands, how high it swings, how the trunk moves
    "walk": dict(
        stride=1.62,
        duty=0.63,
        lands={"heel_l": 0.0, "hoof_l": 0.25, "heel_r": 0.5, "hoof_r": 0.75},
        lift=(0.10, 0.08),
        sink=-0.022,
        bob=0.010,
        beats=2,
        late=0.1,
        neck=7,
        nod=3.5,
        tail=(36, 74, 88),
    ),
    "trot": dict(
        stride=2.55,
        duty=0.40,
        lands={"heel_l": 0.0, "hoof_r": 0.0, "heel_r": 0.5, "hoof_l": 0.5},
        lift=(0.24, 0.17),
        sink=-0.012,
        bob=0.030,
        beats=2,
        late=0.45,
        neck=13,
        nod=1.2,
        tail=(14, 48, 72),
    ),
}
GALLOP, SEAT, HANDS, STIRRUP = (
    3.96,
    np.array([0.13, 1.70, 0.0]),
    np.array([0.50, 1.93, 0.075]),
    np.array([0.20, 1.10, 0.425]),
)
TAIL = (0.34, 0.68)
EYE = np.array([1.642, 1.800, 0.089])
wave = lambda p: np.sin(2 * np.pi * p)
smooth = lambda u: u * u * (3 - 2 * u)


def z(deg):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


def yaw(deg):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1.0, 0], [-s, 0, c]])


def tailed(r):
    """The clip's tail has two bones, too few for hair that lags and bends: a third takes the lower half."""
    dock, end = r["pivot"]["tail"], r["ends"]["brush"]
    way = (end - dock) / np.linalg.norm(end - dock)
    BONES["wisp"] = ("wisp", "tip", "brush")
    AT["wisp"] = len(NAMES)
    NAMES.append("wisp")
    UP.append(AT["brush"])
    r["pivot"]["brush"], r["pivot"]["wisp"], r["ends"]["wisp"] = (
        dock + way * TAIL[0],
        dock + way * TAIL[1],
        dock + way * 1.05,
    )
    r["weights"] = np.c_[r["weights"], np.zeros(len(r["weights"]))]
    one = np.eye(3)[None, None].repeat(FRAMES, 0)
    r["turn"] = np.concatenate([r["turn"], one], 1)
    r["move"] = np.concatenate([r["move"], np.zeros((FRAMES, 1, 3))], 1)
    return r


class Horse:
    def __init__(self, r):
        self.r, self.p, self.ends, S, W = r, r["pivot"], r["ends"], r["shapes"], r["weights"]
        self.swing = {
            n: np.degrees(np.unwrap(np.arctan2(r["turn"][:, AT[n], 1, 0], r["turn"][:, AT[n], 0, 0]))) for n in NAMES
        }
        self.sole, self.flat = {}, {}
        for n in ("hoof_r", "hoof_l", "heel_r", "heel_l"):
            k = W[:, AT[n]] > 0.9
            y = S[:, k, 1].min(1)
            f = int(np.argmin(np.where(np.abs(np.gradient(S[:, k, 0].mean(1)) + 0.33) < 0.12, y, 9)))
            low = S[f][k][:, 1] < y[f] + 0.012
            self.sole[n], self.flat[n] = S[0][k][low].mean(0), self.swing[n][f]
        self.level = {n: self.swing[n][6] for n in ("neck", "crest", "head")}

    def chain(self, turn, root, glide=None):
        if glide is None:
            glide = {}
        R, P = {}, {}
        for n in NAMES:
            _, _, up = BONES[n]
            R[n] = turn[n] if np.ndim(turn.get(n, 0)) == 2 else z(turn.get(n, 0))
            P[n] = root + self.p[n] * 1.0 if not up else P[up] + R[up] @ (self.p[n] - self.p[up] + glide.get(n, 0))
        return R, P

    def cells(self, R, P):
        return np.stack([np.c_[R[n], P[n] - R[n] @ self.p[n]] for n in NAMES])

    def reach(self, start, goal, a, b, bend):
        way = goal - start
        far = np.linalg.norm(way[:2])
        d = min(far, (a + b) * 0.9995)
        at = np.arctan2(way[1], way[0])
        k = np.arccos(np.clip((a * a + d * d - b * b) / (2 * a * d), -1, 1)) * bend
        one = at + k
        knee = start[:2] + a * np.array([np.cos(one), np.sin(one)])
        two = np.arctan2(*(start[:2] + way[:2] / far * d - knee)[::-1])
        return np.degrees(one), np.degrees(two), far - d

    def aim(self, n, child):
        v = (self.p[child] if child in self.p else self.ends[n]) - self.p[n]
        return np.degrees(np.arctan2(v[1], v[0])), np.linalg.norm(v[:2])

    def leg(self, turn, root, foot, sole, hoof, swing, glide):
        """Hangs one leg from the trunk so that its sole stands at `sole`; returns how many centimetres were out of reach."""
        s = foot[-1]
        top, mid, low = (
            (f"arm_{s}", f"fore_{s}", f"shin_{s}")
            if foot.startswith("hoof")
            else (f"thigh_{s}", f"gaskin_{s}", f"shank_{s}")
        )
        front = foot.startswith("hoof")
        turn[top] = swing
        glide[top] = np.array([glide.get(top, 0), 0, 0]) if np.ndim(glide.get(top, 0)) == 0 else glide[top]
        turn[foot] = self.flat[foot] + hoof
        for n in (mid, low):
            turn[n] = 0
        _, P = self.chain(turn, root, glide)
        goal = sole - z(turn[foot]) @ (self.sole[foot] - self.p[foot])
        (a0, a), (b0, b) = self.aim(mid, low), self.aim(low, foot)
        one, two, miss = self.reach(P[mid], goal, a, b, 1 if front else -1)
        turn[mid], turn[low] = one - a0, two - b0
        self.straight = np.linalg.norm((goal - P[mid])[:2]) / (a + b)
        return miss * 100

    def carriage(self, turn, neck, tail, sway=0):
        turn |= {
            "neck": self.level["neck"] + neck,
            "crest": self.level["crest"] + neck * 0.8,
            "head": self.level["head"] + neck * 0.15,
            "tail": yaw(sway) @ z(tail[0]),
            "brush": yaw(sway * 1.8) @ z(tail[1]),
            "wisp": yaw(sway * 2.4) @ z(tail[2]),
        }

    def pose(self, gait, p):
        """The trunk comes down just far enough for every carrying leg to reach, so hooves never leave the ground early."""
        drop = 0.0
        for _ in range(6):
            cells, miss = self.step(gait, p, drop)
            if miss < 0.15:
                break
            drop += miss / 100 * 1.15
        return cells, miss

    def step(self, gait, p, drop):
        g = GAITS[gait]
        turn, glide, miss = {}, {}, []
        root = np.array([0, -g["sink"] - g["bob"] * np.cos(2 * np.pi * g["beats"] * (p - g["late"])) - drop, 0])
        turn["spine"] = -1.0 + 0.7 * wave(p * 2 + 0.1)
        turn["pelvis"] = turn["spine"] - 1.0 * wave(p * 2 + 0.35)
        self.carriage(turn, g["neck"] + g["nod"] * wave(p * 2 + 0.05), g["tail"], 5 * wave(p))
        for foot, lands in g["lands"].items():
            front = foot.startswith("hoof")
            u, duty, half = (p - lands) % 1, g["duty"], g["stride"] * g["duty"] / 2
            middle = 0.69 if front else -0.79
            if u < duty:
                k = u / duty
                x, y = half - 2 * half * k, 0.0
                off = smooth(np.clip((k - 0.78) / 0.22, 0, 1))
                hoof = -30 * off
                y = 0.045 * off
            else:
                k = (u - duty) / (1 - duty)
                e = smooth(k)
                x = -half + 2 * half * (0.35 * k + 0.65 * e)
                y = 0.045 * (1 - k) ** 3 + g["lift"][0 if front else 1] * np.sin(np.pi * k**0.8) ** 1.5
                hoof = (
                    -30 * (1 - smooth(min(1, k * 1.15)))
                    - (62 if front else 40) * np.sin(np.pi * min(1, k * 1.1)) ** 1.6 * (g["lift"][0] / 0.24) ** 0.45
                    + 7 * np.sin(np.pi * np.clip((k - 0.75) / 0.25, 0, 1))
                )
            glide[f"arm_{foot[-1]}" if front else f"thigh_{foot[-1]}"] = (0.14 if front else 0.0) * x / half
            sideways = self.sole[foot][2] * (0.92 if gait == "walk" else 0.86)
            miss.append(
                self.leg(
                    turn,
                    root,
                    foot,
                    np.array([middle + x, y, sideways]),
                    hoof,
                    (17 * x / half + 1 if front else 24 * x / half + 12),
                    glide,
                )
            )
        R, P = self.chain(turn, root, glide)
        return self.cells(R, P), max(miss)

    def stand(self, p):
        turn, glide = {}, {}
        root = np.array([0, 0.022 + 0.002 * wave(p * 3), 0])
        turn["spine"] = turn["pelvis"] = -1.0
        look = 6 * wave(p)
        self.carriage(turn, 9 + 2.5 * wave(p + 0.2), (40, 80, 90), 9 * wave(p * 2) * max(0, wave(p + 0.1)))
        for foot, x in (("hoof_r", 0.72), ("hoof_l", 0.67), ("heel_r", -0.84), ("heel_l", -0.70)):
            self.leg(
                turn, root, foot, np.array([x, 0, self.sole[foot][2]]), 0, 1 if foot.startswith("hoof") else 12, glide
            )
        turn["head"] = yaw(look) @ z(turn["head"])
        turn["crest"] = yaw(look * 0.7) @ z(turn["crest"])
        turn["neck"] = yaw(look * 0.35) @ z(turn["neck"])
        R, P = self.chain(turn, root, glide)
        return self.cells(R, P)

    def gallop(self, p):
        """The clip itself: four shapes around the moment, smoothly joined, every bone kept rigid; the hooves that reach low come down to the ground."""
        f = p * FRAMES
        i = int(f)
        u = f - i
        w = np.array([-(u**3) + 2 * u**2 - u, 3 * u**3 - 5 * u**2 + 2, -3 * u**3 + 4 * u**2 + u, u**3 - u**2]) / 2
        out = []
        for k, n in enumerate(NAMES):
            R = sum(w[q] * self.r["turn"][(i + q - 1) % FRAMES, k] for q in range(4))
            at = sum(
                w[q] * (self.r["turn"][(i + q - 1) % FRAMES, k] @ self.p[n] + self.r["move"][(i + q - 1) % FRAMES, k])
                for q in range(4)
            )
            a, _, b = np.linalg.svd(R)
            R = a @ np.diag([1, 1, np.linalg.det(a @ b)]) @ b
            out.append(np.c_[R, at - R @ self.p[n]])
        out = np.stack(out)
        air = np.array([0, 0, 0, 0.02, 0.10, 0.17, 0.15, 0.07, 0, 0, 0, 0])
        out[:, 1, 3] -= sum(w[q] * air[(i + q - 1) % FRAMES] for q in range(4))
        hung = {
            "tail": yaw(5 * wave(p + 0.1)) @ z(-12 + 7 * wave(p - 0.05)),
            "brush": yaw(11 * wave(p - 0.08)) @ z(10 + 13 * wave(p - 0.22)),
            "wisp": yaw(18 * wave(p - 0.24)) @ z(34 + 20 * wave(p - 0.42)),
        }
        for n, turn in hung.items():
            up = out[AT[BONES[n][2]]]
            out[AT[n]] = np.c_[turn, up[:, :3] @ self.p[n] + up[:, 3] - turn @ self.p[n]]
        return out


def skinned(v, w, cells):
    return np.einsum("vk,kij,vj->vi", w, cells[:, :, :3], v) + np.einsum("vk,ki->vi", w, cells[:, :, 3])


# --- coat, hair and tack: one sheet of 1536 x 1024, the coat on the left, small swatches on the right
BOX = {
    "cloth": (1040, 16, 480, 224),
    "leather": (1040, 256, 224, 224),
    "strap": (1280, 256, 112, 224),
    "iron": (1408, 256, 112, 224),
    "hair": (1040, 496, 480, 512),
}


def at(box, u, v):
    x, y, w, h = BOX[box]
    return np.stack([(x + 3 + np.asarray(u) * (w - 6)) / 1536, (y + 3 + np.asarray(v) * (h - 6)) / 1024], -1)


def sheet(skin):
    im = Image.open(io.BytesIO(skin)).convert("RGB")
    a = np.asarray(im, float) / 255
    grey = np.abs(a - 0.5).max(2) < 0.03
    mean = np.asarray(im.filter(ImageFilter.GaussianBlur(26)).convert("L"), float) / 255
    l = a @ [0.3, 0.59, 0.11]
    fine = np.clip(l / np.maximum(mean, 0.08), 0.6, 1.5)
    X, Y = np.meshgrid(np.arange(1024), np.arange(1024))
    mouth = (X > 730) & (Y < 270) | (X > 500) & (X < 625) & (Y > 200) & (Y < 315)
    pink = mouth & (a[..., 0] - a[..., 1] > 0.17) & (a[..., 0] > 0.5)
    teeth = (l > 0.62) & (np.arange(1024)[None, :] > 740) & (np.arange(1024)[:, None] < 270)
    coat = np.array([0.120, 0.104, 0.098]) * (0.62 + 0.75 * np.clip(l, 0, 0.7)[..., None]) * fine[..., None] ** 0.8
    coat = np.where((pink | teeth)[..., None], a * 0.8, coat)
    coat[grey] = (0.11, 0.097, 0.092)
    eye = np.zeros((1024, 1024), bool)
    eye[295:380, 497:560] = True
    coat[eye & ~grey] = a[eye & ~grey] * 0.9
    out = Image.new("RGBA", (1536, 1024), (30, 27, 26, 255))
    out.paste(Image.fromarray((np.clip(coat, 0, 1) * 255).astype("u1")), (0, 0))
    d = ImageDraw.Draw(out)
    rng = np.random.default_rng(7)
    x, y, w, h = BOX["cloth"]
    d.rectangle([x, y, x + w, y + h], fill=(30, 52, 78, 255))
    d.rectangle([x + 14, y - 5, x + w - 14, y + h - 16], outline=(226, 178, 74, 255), width=11)
    for box, c in (("leather", (74, 41, 25)), ("strap", (40, 25, 19)), ("iron", (176, 180, 184))):
        x, y, w, h = BOX[box]
        n = (
            np.asarray(Image.fromarray((rng.random((28, 14)) * 255).astype("u1")).resize((w, h), Image.BICUBIC), float)
            / 255
        )
        out.paste(
            Image.fromarray((np.array(c)[None, None] * (0.86 + 0.28 * n[..., None])).clip(0, 255).astype("u1")), (x, y)
        )
    x, y, w, h = BOX["leather"]
    d.rectangle([x + 8, y + 8, x + w - 8, y + h - 8], outline=(112, 70, 42, 255), width=2)
    x, y, w, h = BOX["hair"]
    hair = Image.new("RGBA", (w, h), (24, 21, 21, 0))
    q = ImageDraw.Draw(hair)
    for k in range(560):
        a0 = rng.uniform(0, w)
        long = h * (0.99 if rng.random() < 0.35 else rng.uniform(0.55, 0.97))
        lean, bend = rng.normal(0, 14), rng.normal(0, 10)
        g = int(rng.uniform(14, 36))
        pts = [(a0 + lean * t + bend * np.sin(3 * t), t * long) for t in np.linspace(0, 1, 9)]
        q.line(pts, fill=(g + 3, g, g, 255), width=int(rng.choice([2, 3, 4, 5])))
    out.paste(hair, (x, y))
    return out


def pieces(n, tri):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]]])
    return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)


class Parts:
    def __init__(self, body, weights, tri):
        self.v, self.uv, self.t, self.w, self.base, self.bw, self.bt = (
            [body],
            [],
            [tri],
            [weights],
            len(body),
            weights,
            body[tri],
        )
        self.n = len(body)

    def add(self, v, uv, t, w):
        self.v.append(np.asarray(v, float))
        self.uv.append(uv)
        self.t.append(np.asarray(t) + self.n)
        self.w.append(w)
        self.n += len(v)

    def shot(self, o, d):
        """Where rays from inside leave the skin for the last time."""
        a, b, c = self.bt[:, 0], self.bt[:, 1], self.bt[:, 2]
        e1, e2 = b - a, c - a
        out = []
        for p, q in zip(o, d):
            h = np.cross(q, e2)
            det = (e1 * h).sum(1)
            f = 1 / np.where(np.abs(det) < 1e-12, 1e-12, det)
            s = p - a
            u = f * (s * h).sum(1)
            k = np.cross(s, e1)
            v = f * (k @ q)
            t = f * (e2 * k).sum(1)
            ok = (u > -1e-6) & (v > -1e-6) & (u + v < 1 + 1e-6) & (t > 0)
            out.append(t[ok].max() if ok.any() else np.nan)
        out = np.array(out)
        return np.where(np.isnan(out), np.nanmedian(out), out)

    def near(self, v):
        from scipy.spatial import cKDTree

        far, k = cKDTree(self.v[0]).query(v, k=6)
        s = 1 / np.maximum(far, 1e-4)
        return np.einsum("vk,vkb->vb", s / s.sum(1, keepdims=True), self.bw[k])

    def grid(self, v, box, flip=False, weights=None, turn=False):
        r, c = v.shape[:2]
        i = np.arange((r - 1) * (c - 1))
        a = i // (c - 1) * c + i % (c - 1)
        t = np.concatenate([np.stack([a, a + 1, a + c], 1), np.stack([a + 1, a + c + 1, a + c], 1)])
        t = t[:, ::-1] if flip else t
        U, V = np.meshgrid(np.linspace(0, 1, c), np.linspace(0, 1, r))
        uv = at(box, *((V, U) if turn else (U, V)))
        p = v.reshape(-1, 3)
        self.add(p, uv.reshape(-1, 2), t, self.near(p) if weights is None else weights)

    def round(self, along, angles, offset, tilt=lambda x: 0.0, axis=1.32):
        """A piece of cloth or leather laid on the barrel: x along, angle from the spine down each side, metres off the skin."""
        X, A = np.meshgrid(along, np.radians(angles), indexing="ij")
        d = np.stack([np.zeros_like(X), np.cos(A), np.sin(A)], -1)
        o = np.stack([X + np.vectorize(tilt)(np.abs(A)), np.full_like(X, axis), np.zeros_like(X)], -1)
        far = self.shot(o.reshape(-1, 3), d.reshape(-1, 3)).reshape(X.shape)
        skin = far.copy()
        for _ in range(2):
            far[1:-1] = (far[:-2] + 2 * far[1:-1] + far[2:]) / 4
            far[:, 1:-1] = (far[:, :-2] + 2 * far[:, 1:-1] + far[:, 2:]) / 4
        far = np.maximum(far, skin)
        return o + d * (far + offset(X, np.degrees(A)))[..., None]


def one(names, n):
    w = np.zeros((n, len(NAMES)))
    [w.__setitem__((slice(None), AT[k]), s) for k, s in names.items()]
    return w


def dressed(horse):
    r = horse.r
    body, w = r["shapes"][0], r["weights"]
    p = Parts(body, w, r["tri"])
    seat = one({"spine": 1.0}, 1)[0]
    stiff = lambda v, k=0.75: p.near(v.reshape(-1, 3)) * (1 - k) + seat * k
    ease = lambda e, a, b: smooth(np.clip((e - a) / (b - a), 0, 1))
    cloth = p.round(
        np.linspace(-0.37, 0.42, 17),
        np.linspace(-104, 104, 31),
        lambda x, a: 0.017 + 0.014 * (1 - ease(np.abs(a), 14, 34)),
        lambda a: 0.02 * a,
    )
    p.grid(cloth.transpose(1, 0, 2), "cloth", weights=stiff(cloth.transpose(1, 0, 2), 0.4))

    def leather(x, a):
        u = (x + 0.24) / 0.54
        top = 1 - ease(np.abs(a), 16, 42)
        return (
            0.026
            + 0.012 * (1 - ease(np.abs(a), 60, 88))
            + top * (0.030 + 0.050 * ease(u, 0.55, 0.0) ** 1.5 + 0.058 * ease(u, 0.70, 1.0) ** 1.4)
        )

    saddle = p.round(
        np.linspace(-0.24, 0.30, 19), np.linspace(-88, 88, 35), leather, lambda a: 0.05 * np.sin(min(a, 1.6))
    )
    saddle.copy()
    p.grid(saddle.transpose(1, 0, 2), "leather", weights=stiff(saddle.transpose(1, 0, 2)))
    skin = lambda x, a: 0.012 + 0 * x
    for row in (0, -1):
        rim = np.stack(
            [
                saddle[row],
                (
                    p.round(
                        np.array([-0.24, 0.30]), np.linspace(-88, 88, 35), skin, lambda a: 0.05 * np.sin(min(a, 1.6))
                    )
                )[row],
            ]
        )
        p.grid(rim, "leather", weights=stiff(rim))
    girth = p.round(np.linspace(0.13, 0.215, 4), np.linspace(80, 280, 25), lambda x, a: 0.012 + 0 * x, axis=1.28)
    p.grid(girth, "strap", turn=True)
    for s in (-1, 1):
        top, low = np.array([0.15, 1.52, s * 0.345]), STIRRUP * [1, 1, s] + [0, 0.10, s * 0.01]
        line = np.linspace(top, low, 6)[:, None] + np.array([[-0.013, 0, 0], [0.013, 0, 0]])[None]
        line[1:-1, :, 2] += s * 0.03
        p.grid(line, "strap", weights=stiff(line, 1.0))
        a = np.linspace(-np.pi, np.pi, 17)
        ring = np.stack([np.zeros(17), 0.062 * np.cos(a) - 0.02 - 0.01 * (np.cos(a) < -0.7), 0.058 * np.sin(a)], 1)
        iron = np.stack(
            [
                (low - [0, 0.04, 0]) + ring * k + [x, 0, 0]
                for x, k in ((-0.018, 0.94), (-0.018, 1.08), (0.018, 1.08), (0.018, 0.94), (-0.018, 0.94))
            ]
        )
        p.grid(iron, "iron", weights=stiff(iron, 1.0))
    # bridle: bands around the head, laid on from inside
    poll, nose = horse.p["head"], horse.ends["head"]
    ahead = (nose - poll) / np.linalg.norm(nose - poll)
    over = np.array([-ahead[1], ahead[0], 0])
    side = np.array([0, 0, 1.0])
    core = lambda t: poll + ahead * t - over * 0.075
    headed = lambda v: one({"head": 1.0}, v.reshape(-1, 3).shape[0])

    def band(t0, t1, a0, a1, wide, off=0.007, n=22):
        t, a = np.linspace(t0, t1, n), np.radians(np.linspace(a0, a1, n))
        o = np.stack([core(q) for q in t])
        d = over * np.cos(a)[:, None] + side * np.sin(a)[:, None]
        pts = []
        for k in (-0.5, 0.5):
            along = np.gradient(o + d * 0.1, axis=0)
            along /= np.linalg.norm(along, axis=1, keepdims=True)
            across = np.cross(along, d)
            q = o + across * wide * k
            far = p.shot(q, d)
            far[1:-1] = (far[:-2] + 2 * far[1:-1] + far[2:]) / 4
            pts.append(q + d * (far + off)[:, None])
        v = np.stack(pts, 1)
        p.grid(v, "strap", weights=headed(v))
        return v

    long = np.linalg.norm(nose - poll)
    band(0.62 * long, 0.62 * long, -180, 180, 0.024, n=34)
    band(0.12 * long, 0.12 * long, -112, 112, 0.024)
    for s in (-1, 1):
        cheek = band(0.05 * long, 0.88 * long, s * 62, s * 88, 0.02)
        bit = cheek[-1].mean(0)
        a = np.linspace(-np.pi, np.pi, 13)
        ring = np.stack(
            [
                bit + side * s * 0.008 + (ahead * np.cos(a)[:, None] + over * np.sin(a)[:, None]) * q
                for q in (0.026, 0.036)
            ]
        )
        p.grid(ring, "iron", weights=headed(ring))
        hand = HANDS * [1, 1, s]
        u = np.linspace(0, 1, 15)
        run = bit + (hand - bit) * u[:, None]
        run[:, 1] -= 0.10 * np.sin(np.pi * u)
        run[:, 2] += s * 0.11 * np.sin(np.pi * u) ** 0.7
        v = np.stack([run + [0, k, 0] for k in (-0.0095, 0.0095)], 1)
        share = np.repeat(u, 2)
        rein = one({"head": 1.0}, 30) * (1 - share)[:, None] + seat * share[:, None]
        p.grid(v, "strap", weights=rein)
    # mane, forelock and tail: soft cards of painted strands
    rng = np.random.default_rng(3)
    crest = []
    for x in np.linspace(0.52, 1.37, 40):
        k = (np.abs(body[:, 0] - x) < 0.05) & (np.abs(body[:, 2]) < 0.06) & (w[:, AT["head"]] < 0.6)
        crest.append([x, body[k, 1].max() if k.any() else np.nan, 0])
    crest = np.array(crest)
    ok = ~np.isnan(crest[:, 1])
    crest[:, 1] = np.interp(crest[:, 0], crest[ok, 0], crest[ok, 1])
    crest[1:-1, 1] = (crest[:-2, 1] + crest[1:-1, 1] + crest[2:, 1]) / 3

    def lock(v, u0, wide, weights=None):
        r0, c0 = v.shape[:2]
        U, V = np.meshgrid(np.linspace(u0, u0 + wide, c0), np.linspace(0, 1, r0))
        i = np.arange((r0 - 1) * (c0 - 1))
        a = i // (c0 - 1) * c0 + i % (c0 - 1)
        q = v.reshape(-1, 3)
        p.add(
            q,
            at("hair", U, V).reshape(-1, 2),
            np.concatenate([np.stack([a, a + 1, a + c0], 1), np.stack([a + 1, a + c0 + 1, a + c0], 1)]),
            p.near(q) if weights is None else weights,
        )

    slope = np.gradient(crest[:, 1], crest[:, 0])
    for layer in range(3):
        for k in range(0, 37, 2):
            c = crest[min(39, k + layer % 2)]
            m = slope[k]
            thin = 1 - 0.55 * ease(k, 28, 38)
            back = np.array([-1, -m, 0]) / np.hypot(1, m)
            down = np.array([m, -1, 0]) / np.hypot(1, m)
            fall = (0.24 + 0.05 * np.sin(k * 0.4)) * (1 - 0.13 * layer) * rng.uniform(0.9, 1.1)
            u = np.linspace(0, 1, 7)
            s = 1
            mid = c + np.outer(u * fall, down * 0.75 + [0, -0.35, 0]) + np.outer(0.10 * u**1.4 * 0.7, back)
            z0 = 0.018 + 0.012 * layer
            np.interp(mid[:, 1], np.sort(body[:, 1])[::60], np.sort(body[:, 1])[::60])
            wide = []
            for q in mid:
                near = (np.abs(body[:, 0] - q[0]) < 0.05) & (np.abs(body[:, 1] - q[1]) < 0.05)
                wide.append(body[near, 2].max() if near.any() else 0.05)
            wide = np.maximum.accumulate(np.array(wide))
            wide[0] = -0.02
            wide[1] = max(wide[1], 0.035)
            out = wide + z0 * np.minimum(1, u * 4) + rng.uniform(0, 0.01)
            v = np.stack(
                [
                    np.c_[
                        mid[:, 0] + e * 0.062 * thin * (1 - 0.25 * u), mid[:, 1] + e * 0.062 * thin * m * (1 - u), out
                    ]
                    for e in (-1, 1)
                ],
                1,
            )
            lock(v, rng.uniform(0, 0.72), 0.27)
    brow = np.linspace(0.0, 0.26, 6)
    lay = p.shot(np.stack([core(q) for q in brow]), np.repeat(over[None], 6, 0))
    for k in range(5):
        e = (k - 2) * 0.022
        u = np.linspace(0, 1, 6)
        mid = (
            np.stack([core(q) for q in brow * rng.uniform(0.8, 1.0)])
            + over * (lay + 0.008 + 0.012 * np.sin(np.pi * u))[:, None]
        )
        v = np.stack(
            [mid + side * (e * (1 + u[:, None] * 0.7) + q * 0.028 * (1 - 0.5 * u[:, None])) for q in (-1, 1)], 1
        )
        lock(v, rng.uniform(0, 0.8), 0.18, one({"head": 1.0}, 12))
    dock, end = horse.p["tail"], horse.ends["brush"]
    way = (end - dock) / np.linalg.norm(end - dock)
    a_tail = np.cross(way, side)
    for k in range(22):
        a = k * 2.4
        ring = 0.026 if k < 11 else 0.04
        long_ = rng.uniform(0.92, 1.12) * (1 if k < 13 else 0.84)
        u = np.linspace(0, 1, 13)
        swell = np.sin(np.pi * np.clip(u * 0.85 + 0.12, 0, 1)) ** 0.8
        out = a_tail * np.cos(a) + side * np.sin(a) * 0.85
        mid = dock + np.outer(u * long_, way) + np.outer(ring * (0.6 + 1.5 * swell), out)
        across = side * np.cos(a) * 0.9 - a_tail * np.sin(a)
        v = np.stack([mid + across * (q * 0.055 * (0.5 + 0.9 * swell))[:, None] for q in (-1, 1)], 1)
        far = np.repeat(u, 2) * long_
        low, last = (ease(far, k - 0.16, k + 0.16)[:, None] for k in TAIL)
        lock(
            v,
            rng.uniform(0, 0.76),
            0.24,
            one({"tail": 1.0}, 26) * (1 - low)
            + one({"brush": 1.0}, 26) * low * (1 - last)
            + one({"wisp": 1.0}, 26) * last,
        )
    coat = r["uv"].copy()
    side_of = np.abs(body[:, 2])
    ball = (w[:, AT["head"]] > 0.99) & (np.linalg.norm(np.c_[body[:, :2], side_of] - EYE, axis=1) < 0.036)
    _, piece = pieces(len(body), r["tri"])
    for k in np.unique(
        piece[ball]
    ):  # the eyeballs point at the tongue in the maker's sheet; they get its dark eye instead
        own = piece == k
        if own.sum() < 700 and np.linalg.norm(np.c_[body[own, :2], side_of[own]].mean(0) - EYE) < 0.03:
            coat[own] = (np.array([527, 326]) + (body[own, :2] - body[own, :2].mean(0)) * [1, -1] / 0.03 * 20) / 1024
    uv = np.concatenate([coat * [1024 / 1536, 1.0], *p.uv])
    return np.concatenate(p.v), uv, np.concatenate(p.t), np.concatenate(p.w)


def normals(v, t):
    n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    out = np.zeros_like(v)
    _, same = np.unique(np.round(v, 4), axis=0, return_inverse=True)
    same = same.reshape(-1)
    acc = np.zeros((same.max() + 1, 3))
    for k in range(3):
        np.add.at(acc, same[t[:, k]], n)
    out = acc[same]
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)


# --- the rider, in the figure's own space: centimetres, y ahead, x to the left, z up
raw = lambda v: np.array([-v[2], v[0], v[1]]) * 100


def arm(b, side, sign, hand):
    up, low, end = f"upperarm_{side}", f"lowerarm_{side}", f"hand_{side}"
    a, c = np.linalg.norm(b.rt[b.at(low)] - b.rt[b.at(up)]), np.linalg.norm(b.rt[b.at(end)] - b.rt[b.at(low)])
    s = b.spot(up).copy()
    way = hand - s
    far = min(np.linalg.norm(way), (a + c) * 0.995)
    way = way / np.linalg.norm(way)
    along = (a * a - c * c + far * far) / (2 * far)
    pole = np.array([0.35 * sign, -0.75, -0.65])
    pole -= way * (pole @ way)
    pole /= np.linalg.norm(pole)
    elbow = s + way * along + pole * np.sqrt(max(0, a * a - along * along))
    b.aim(up, low, elbow - s)
    b.aim(low, end, s + way * far - elbow)


def rider(body, cell, hips, lean, head):
    """`cell` moves the saddle; hips and hands and feet go with it, the back stays with him."""
    move = lambda v: cell[:, :3] @ v + cell[:, 3]
    b = body()
    b.spin("pelvis", about("x", -lean * 0.55))
    [b.spin(n, about("x", -lean * 0.15)) for n in ("spine_01", "spine_02", "spine_03")]
    b.spin("neck_01", about("x", head * 0.4))
    b.spin("head", about("x", head * 0.6))
    b.t += raw(hips) - (b.spot("thigh_l") + b.spot("thigh_r")) / 2
    for side, sign in (("l", 1), ("r", -1)):
        foot = raw(move(STIRRUP * [1, 1, -sign]))
        b.leg(side, foot + [0, -4, 9.0], [0.62 * sign, 1.0, 0.25], about("x", 7) @ about("z", -13 * sign))
        arm(b, side, sign, raw(move(HANDS * [1, 1, -sign])) - [0, 9, -1])
    b.r = about("z", -90) @ b.r
    b.t = b.t @ about("z", -90).T
    return b


def main():
    horse = Horse(tailed(rig()))
    v, uv, t, w = dressed(horse)
    names, parents, kept, rest, start = skeleton()
    order = [names.index(k) for k in kept]
    body = lambda: Body(names, parents, rest, start)

    def cells(b):
        m = b.r @ np.swapaxes(rest[0], 1, 2)
        s = b.t - np.einsum("bij,bj->bi", m, rest[1])
        m = AX @ m @ AX.T
        return np.concatenate([m, (s @ AX.T / 100)[:, :, None]], 2)[order]

    frames, people, acts, miss = [], [], {}, 0
    for act, (count, fps) in COUNT.items():
        own = []
        for k in range(count):
            p = k / count
            if act == "stand":
                own.append(horse.stand(p))
            elif act == "gallop":
                own.append(horse.gallop(p))
            else:
                c, m = horse.pose(act, p)
                own.append(c)
                miss = max(miss, m)
        spots = np.stack([c[0][:, :3] @ SEAT + c[0][:, 3] for c in own])
        level = spots.mean(0)
        acts[act] = [
            len(frames),
            count,
            fps,
            0 if act == "stand" else GALLOP if act == "gallop" else GAITS[act]["stride"],
        ]
        for k, (c, s) in enumerate(zip(own, spots)):
            p = k / count
            over = np.array([0, 0.115, 0])
            if act == "stand":
                hips, lean, head = s + over, 1.5 + wave(p * 3) * 0.6, 0
            elif act == "walk":
                hips, lean, head = s + over + [0.012 * wave(p * 2), 0, 0], 3 + 1.5 * wave(p * 2 + 0.2), 2
            elif act == "trot":
                up = max(0, np.sin(2 * np.pi * (p - 0.02))) ** 0.9
                hips, lean, head = s + over + [0.075 * up, 0.105 * up, 0], 11 + 5 * up, 8
            else:
                hips, lean, head = (
                    level * [1, 0.72, 1] + s * [0, 0.28, 0] + over + [0.03, 0.10, 0],
                    31 + 3 * wave(p + 0.1),
                    24,
                )
            people.append(cells(rider(body, c[0], hips, lean, head)))
        frames += own
    top = np.argsort(-w, 1)[:, :3]
    share = np.take_along_axis(w, top, 1)
    share /= share.sum(1, keepdims=True)
    OUT.mkdir(exist_ok=True)
    n = normals(v, t)
    lows = [round(float(skinned(v[:8595], w[:8595], c)[:, 1].min()), 3) for c in frames]
    sheet(horse.r["skin"]).save(PAGE / f"{NAME}.webp", quality=86, method=5)
    (PAGE / f"{NAME}.bones").write_bytes(np.array(frames, "<f2").reshape(len(frames), -1).tobytes())
    (PAGE / f"me-{NAME}.bones").write_bytes(np.array(people, "<f2").reshape(len(people), -1).tobytes())
    (PAGE / f"{NAME}.json").write_text(
        json.dumps(
            {
                "id": NAME,
                "bones": len(NAMES),
                "frames": len(frames),
                "acts": acts,
                "rider": {"id": "me", "poses": f"me-{NAME}", "bones": len(kept)},
            }
        )
    )
    for tail, a in (
        ("v", v.astype("<f4")),
        ("n", n.astype("<f4")),
        ("uv", uv.astype("<f4")),
        ("t", t.astype("<u4")),
        ("b", top.astype("u1")),
        ("w", share.astype("<f4")),
    ):
        a.tofile(OUT / f"{NAME}.{tail}")
    print(
        len(v),
        "points",
        len(t),
        "triangles, coat",
        len(horse.r["tri"]),
        "|",
        len(frames),
        "frames | worst reach",
        round(miss, 1),
        "cm | lowest point",
        {a: (min(lows[f : f + c]), max(lows[f : f + c])) for a, (f, c, *_) in acts.items()},
    )


if __name__ == "__main__":
    main()
