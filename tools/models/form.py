"""The middle shape of the women and of the men, and the skin weights around it: what the clothes are cut on."""

import motion
import numpy as np
import people
import rocketbox
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from motion import AT, BONES
from scipy import ndimage
from scipy.spatial import cKDTree
from shape import unit

WHO = {
    "w": ("f001", "f012", "f006", "f017", "f014", "f015", "f009"),
    "m": ("m002", "m004", "m006", "m009", "m024", "m007", "m012", "m022"),
}
FLAT = {"w": ("f001", "f012", "f009"), "m": ("m002", "m009", "m007", "m022", "m024")}
TURNS = 48
STEP = 0.015


def bones(*names):
    return [AT[n] for n in names]


ARMS = bones(*(f"{s} {b}" for s in "LR" for b in ("UpperArm", "Forearm", "Hand")))
ARM = bones("L UpperArm", "L Forearm", "L Hand")
LEG = bones("L Thigh", "L Calf", "L Foot", "L Toe0")
FOOT = bones("L Foot", "L Toe0")


def ease(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def body(code):
    person = next(p for p in people.CAST if p["code"] == code)
    folder, name = person["name"].split("/")
    avatar = rocketbox.avatar(folder, name)
    weights = people.merged(avatar)[:, : len(BONES)]
    part = [str(avatar["materials"][m]).rsplit("_", 1)[-1] for m in avatar["material"]]
    names = list(avatar["bones"])
    fingers = {s: avatar["weights"][:, [i for i, b in enumerate(names) if b.startswith(f"{s} Finger0")]] for s in "LR"}
    return {
        "code": code,
        "points": people.relaxed(avatar, "f" if code.startswith("f") else "m"),
        "triangles": avatar["triangles"],
        "part": np.array(part),
        "weights": weights,
        "thumb": fingers["L"].sum(1),
        "joints": motion.Skeleton(avatar).joints,
        "eye": avatar["joints"][names.index("LEye")],
    }


def tree(who, keep):
    triangles = who["triangles"][keep]
    if not len(triangles):
        return None
    return BVHTree.FromPolygons([Vector(p) for p in who["points"]], [tuple(map(int, t)) for t in triangles])


def reach(skins, start, out, far=0.6):
    """How far the outermost skin is from `start`, the middle one of all bodies."""
    out = unit(out)
    found = []
    for skin in skins:
        at = skin.ray_cast(Vector(start + out * far), Vector(-out))[0] if skin else None
        if at is not None:
            r = float(np.dot(np.array(at) - start, out))
            if r > 0:
                found.append(r)
    return np.median(found) if found else np.nan


def filled(table):
    for column in table.T:
        good = np.isfinite(column)
        if good.any():
            column[:] = np.interp(np.arange(len(column)), np.flatnonzero(good), column[good])
    return table


class Form:
    def __init__(self, gender):
        self.gender = gender
        self.bodies = [body(code) for code in WHO[gender]]
        self.joints = self.bodies[0]["joints"]
        self.eye = self.bodies[0]["eye"]
        j = self.at
        self.neck, self.shoulder, self.hip = j("Neck")[1], j("L UpperArm")[1], j("L Thigh")[1]
        self.knee, self.ankle = j("L Calf")[1], j("L Foot")[1]
        self.waist = self.hip + 0.36 * (self.shoulder - self.hip)
        self.angle = 2 * np.pi * np.arange(TURNS) / TURNS
        self.trunk()
        self.limbs()
        self.points = np.concatenate([b["points"] for b in self.bodies])
        self.weights = np.concatenate([b["weights"] for b in self.bodies])
        flesh = [np.unique(b["triangles"][np.isin(b["part"], ["body", "head"])]) for b in self.bodies]
        ends = np.cumsum([0] + [len(b["points"]) for b in self.bodies])
        self.flesh = np.concatenate([f + e for f, e in zip(flesh, ends, strict=False)])

    def at(self, bone):
        return self.joints[AT[bone]]

    def skins(self, region, least, only=None, parts=("body", "head")):
        out = []
        for b in self.bodies:
            if only and b["code"] not in only:
                continue
            share = b["weights"][:, region].sum(1)[b["triangles"]].min(1)
            out.append(tree(b, (share > least) & np.isin(b["part"], parts)))
        return out

    def trunk(self):
        rest = [i for i in range(len(BONES)) if i not in ARMS and i != AT["Head"]]
        skins = self.skins(rest, 0.6)
        self.high = np.arange(self.hip - 0.03, self.neck + 0.05, STEP)
        middle = []
        for y in self.high:
            front = reach(skins, np.array([0, y, 0.0]), np.array([0, 0, 1.0]))
            back = reach(skins, np.array([0, y, 0.0]), np.array([0, 0, -1.0]))
            middle.append((front - back) / 2)
        self.middle = ndimage.gaussian_filter1d(filled(np.array(middle)[:, None])[:, 0], 3, mode="nearest")
        table = np.array(
            [
                [reach(skins, np.array([0, y, z]), np.array([np.sin(a), 0, np.cos(a)])) for a in self.angle]
                for y, z in zip(self.high, self.middle, strict=True)
            ]
        )
        wide = self.at("L UpperArm")[0] + 0.005
        side = np.abs(np.sin(self.angle))
        table[table < 0.045] = np.nan
        table = np.fmin(filled(table), wide / np.maximum(side, 0.05))
        table = (table + table[:, (-np.arange(TURNS)) % TURNS]) / 2
        table = ndimage.median_filter(table, (5, 1), mode="nearest")
        self.radius = ndimage.gaussian_filter(table, (1.3, 1.4), mode=("nearest", "wrap"))

    def girth(self, y, a):
        """Radius of the trunk; below the hips it falls straight down."""
        row = (np.asarray(y, float) - self.high[0]) / STEP
        column = np.asarray(a, float) / (2 * np.pi) * TURNS
        row, column = np.broadcast_arrays(np.atleast_1d(row), column)
        return ndimage.map_coordinates(
            np.pad(self.radius, ((0, 0), (0, 1)), mode="wrap"), [row, column % TURNS], order=1, mode="nearest"
        )

    def core(self, y):
        return np.interp(y, self.high, self.middle)

    def round(self, y, a, out=0.0):
        """Points around the trunk, `out` metres off the skin."""
        y, a, out = np.broadcast_arrays(np.asarray(y, float), np.asarray(a, float), np.asarray(out, float))
        r = self.girth(y, a) + out
        return np.stack([np.sin(a) * r, y, self.core(y) + np.cos(a) * r], -1)

    def limb(self, names):
        """A bent line through joints: where it is, where it goes, and its two sides, at 0 to 1 along it."""
        joints = np.array([self.at(n) for n in names])
        gone = np.append(0, np.cumsum(np.linalg.norm(np.diff(joints, axis=0), axis=1)))

        def at(s):
            s = np.asarray(s, float) * gone[-1]
            line = np.stack([np.interp(s, gone, joints[:, k]) for k in range(3)], -1)
            line += np.minimum(s, 0)[..., None] * unit(joints[1] - joints[0])
            line += np.maximum(s - gone[-1], 0)[..., None] * unit(joints[-1] - joints[-2])
            before, after = s - 0.04, s + 0.04
            ahead = [
                np.stack([np.interp(np.clip(t, 0, gone[-1]), gone, joints[:, k]) for k in range(3)], -1)
                for t in (before, after)
            ]
            return line, unit(ahead[1] - ahead[0])

        return at, gone[-1], gone[1] / gone[-1]

    def limbs(self):
        self.arm, self.arm_long, self.elbow = self.limb(["L UpperArm", "L Forearm", "L Hand"])
        self.leg, self.leg_long, self.kneed = self.limb(["L Thigh", "L Calf", "L Foot"])
        self.arm_round = self.sleeve(self.arm, np.arange(-0.1, 1.06, 0.04), self.skins(ARM, 0.4), (0, 1, 0))
        self.leg_round = self.sleeve(self.leg, np.arange(0.0, 1.02, 0.04), self.skins(LEG, 0.45), (0, 0, 1))
        ankle = self.at("L Foot")
        self.sole = np.array([ankle[0] + 0.008, 0, ankle[2] + 0.035])
        skins = self.skins([*FOOT, AT["L Calf"]], 0.7, FLAT[self.gender])
        rows = np.arange(0.004, 0.36, 0.012)
        table = np.array(
            [
                [reach(skins, self.sole + [0, y, 0], np.array([np.sin(a), 0, np.cos(a)]), 0.4) for a in self.angle]
                for y in rows
            ]
        )
        self.foot_rows = rows
        self.foot_round = ndimage.gaussian_filter(filled(table), (0.8, 0.7), mode=("nearest", "wrap"))

    def sleeve(self, limb, along, skins, up):
        line, ahead = limb(along)
        table = []
        for p, d in zip(line, ahead, strict=True):
            high, side = self.frame(d, up)
            table.append([reach(skins, p, high * np.cos(a) + side * np.sin(a), 0.3) for a in self.angle])
        table = filled(np.array(table))
        return along, ndimage.gaussian_filter(table, (0.8, 2.0), mode=("nearest", "wrap"))

    @staticmethod
    def frame(ahead, up):
        up = np.broadcast_to(np.asarray(up, float), ahead.shape)
        high = unit(up - ahead * (up * ahead).sum(-1, keepdims=True))
        return high, np.cross(high, ahead)

    def tube(self, limb, table, s, a, out, up):
        """Points around an arm or a leg."""
        along, radius = table
        s, a, out = np.broadcast_arrays(np.asarray(s, float), np.asarray(a, float), np.asarray(out, float))
        line, ahead = limb(s)
        high, side = self.frame(ahead, up)
        row = np.clip((s - along[0]) / (along[1] - along[0]), 0, len(along) - 1)
        wide = np.pad(radius, ((0, 0), (0, 1)), mode="wrap")
        r = ndimage.map_coordinates(wide, [row, (a / (2 * np.pi) * TURNS) % TURNS], order=1, mode="nearest") + out
        return line + (high * np.cos(a)[..., None] + side * np.sin(a)[..., None]) * r[..., None]

    def shoe(self, y, a, out):
        y, a, out = np.broadcast_arrays(np.asarray(y, float), np.asarray(a, float), np.asarray(out, float))
        row = np.clip((y - self.foot_rows[0]) / (self.foot_rows[1] - self.foot_rows[0]), 0, len(self.foot_rows) - 1)
        wide = np.pad(self.foot_round, ((0, 0), (0, 1)), mode="wrap")
        r = ndimage.map_coordinates(wide, [row, (a / (2 * np.pi) * TURNS) % TURNS], order=1, mode="nearest") + out
        return self.sole + np.stack([np.sin(a) * r, y, np.cos(a) * r], -1)

    def weigh(self, points, avoid=(), want=(), near=32, soft=0.035):
        """Bone weights at `points`, from the skins around them."""
        flesh = self.flesh
        if len(avoid):
            flesh = flesh[self.weights[flesh][:, list(avoid)].sum(1) < 0.4]
        if len(want):
            flesh = flesh[self.weights[flesh][:, list(want)].sum(1) > 0.5]
        flat = np.asarray(points, float).reshape(-1, 3)
        far, index = cKDTree(self.points[flesh]).query(flat, near)
        share = np.exp(-(((far - far[:, :1]) / soft) ** 2))
        out = (self.weights[flesh][index] * share[..., None]).sum(1)
        return out / out.sum(1, keepdims=True)
