"""Clips for the people: Rocketbox motion made to loop, and poses solved by reach (pedals, wheels, cane)."""

import numpy as np
import rocketbox
from shape import unit

TRUNK = ["Pelvis", "Spine", "Spine1", "Spine2", "Neck", "Head"]
ARM = ["Clavicle", "UpperArm", "Forearm", "Hand"]
LEG = ["Thigh", "Calf", "Foot", "Toe0"]
BONES = TRUNK + [f"{side} {bone}" for limb in (ARM, LEG) for side in "LR" for bone in limb]
AT = {bone: i for i, bone in enumerate(BONES)}
PARENT = [-1, 0, 1, 2, 3, 4, 4, 6, 7, 8, 4, 10, 11, 12, 1, 14, 15, 16, 1, 18, 19, 20]
RIDE = {"seat": (0, 0.95, -0.28), "grip": (0.25, 1.08, 0.2), "bracket": (0, 0.34, -0.145), "crank": 0.17, "tread": 0.11}


def times(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a, float), -1, 0)
    bx, by, bz, bw = np.moveaxis(np.asarray(b, float), -1, 0)
    return np.stack(
        [
            aw * bx + ax * bw + ay * bz - az * by,
            aw * by - ax * bz + ay * bw + az * bx,
            aw * bz + ax * by - ay * bx + az * bw,
            aw * bw - ax * bx - ay * by - az * bz,
        ],
        -1,
    )


def back(q):
    return np.asarray(q) * [-1, -1, -1, 1]


def spun(q, v):
    q, v = np.asarray(q, float), np.asarray(v, float)
    t = 2 * np.cross(q[..., :3], v)
    return v + q[..., 3:] * t + np.cross(q[..., :3], t)


def about(axis, angle):
    return np.append(np.asarray(axis, float) * np.sin(angle / 2), np.cos(angle / 2))


def blend(a, b, t):
    b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b)
    return unit(a + (b - a) * t)


def axes(ahead, side):
    x = unit(ahead)
    y = unit(side - x * np.dot(side, x))
    return np.stack([x, y, np.cross(x, y)], 1)


def turn(ahead0, side0, ahead1, side1):
    """The rotation that takes one direction and its side to another."""
    m = axes(ahead1, side1) @ axes(ahead0, side0).T
    w = np.sqrt(max(0, 1 + m[0, 0] + m[1, 1] + m[2, 2])) / 2
    if w > 1e-3:
        return np.array([m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], 4 * w * w]) / (4 * w)
    k = int(np.argmax(np.diag(m)))
    i, j = (k + 1) % 3, (k + 2) % 3
    s = np.sqrt(max(0, 1 + m[k, k] - m[i, i] - m[j, j])) * 2
    q = np.zeros(4)
    q[[k, i, j, 3]] = s / 4, (m[i, k] + m[k, i]) / s, (m[j, k] + m[k, j]) / s, (m[j, i] - m[i, j]) / s
    return q


class Clip:
    """World rotations of the bones, row by row, and where the pelvis is."""

    def __init__(self, turns, pelvis, fps, stride=0.0):
        turns = np.array(turns, float)
        for row in range(1, len(turns)):
            turns[row] = np.where((turns[row] * turns[row - 1]).sum(-1, keepdims=True) < 0, -turns[row], turns[row])
        self.turns, self.pelvis, self.fps, self.stride = turns, np.array(pelvis, float), fps, stride
        self.extra = None


def leg(joints, bones):
    hip, knee, ankle = (joints[bones.index(f"L {n}")] for n in ("Thigh", "Calf", "Foot"))
    return np.linalg.norm(hip - knee) + np.linalg.norm(knee - ankle)


def captured(name, start=0, rows=None, step=1, mix=8, moving=False):
    """A clip that loops: a walk without its way forward, or a window whose end is blended into its start."""
    source = rocketbox.clip(name, moving)
    names = list(source["bones"])
    pick = [names.index(b) for b in BONES]
    turns, pelvis = source["turns"][:, pick], source["joints"][:, pick[0]].copy()
    size, fps = leg(source["joints"][0], names), float(source["fps"])
    if moving:
        far = pelvis[-1, 2] - pelvis[0, 2]
        pelvis[:, 2] -= pelvis[0, 2] + far * np.arange(len(pelvis)) / (len(pelvis) - 1)
        return Clip(turns[:-1], pelvis[:-1], fps, far), size
    rows = rows or len(turns) - 1
    out, at = turns[start : start + rows].copy(), pelvis[start : start + rows].copy()
    for i in range(mix):
        share, late, early = (i + 1) / (mix + 1), rows - mix + i, max(start - mix + i, 0)
        out[late] = blend(out[late], turns[early], share)
        at[late] += (pelvis[early] - at[late]) * share
    at[:, [0, 2]] -= at[:, [0, 2]].mean(0)
    return Clip(out[::step], at[::step], fps / step), size


class Skeleton:
    """One person's joints at rest, and the ways to reach for things."""

    def __init__(self, avatar):
        names = list(avatar["bones"])
        pick = [names.index(b) for b in BONES]
        self.joints, self.rest = avatar["joints"][pick], avatar["turns"][pick]
        self.leg = leg(avatar["joints"], names)
        self.finger = {s: [avatar["joints"][names.index(f"{s} Finger{k}")] for k in (1, 2, 4)] for s in ("L", "R")}

    def follow(self, moved, pelvis):
        """Joints after each bone has turned by `moved` from rest."""
        out = np.zeros_like(self.joints)
        for i, parent in enumerate(PARENT):
            if parent < 0:
                out[i] = pelvis
            else:
                out[i] = out[parent] + spun(moved[parent], self.joints[i] - self.joints[parent])
        return out

    def bend(self, root, target, first, second, pole):
        ahead = target - root
        far = np.linalg.norm(ahead)
        reach = min(far, (first + second) * 0.998)
        ahead = ahead / far
        along = (reach**2 + first**2 - second**2) / (2 * reach)
        side = unit(pole - ahead * np.dot(pole, ahead))
        return root + ahead * along + side * np.sqrt(max(0, first**2 - along**2)), root + ahead * reach, side

    def step(self, moved, joints, side, ankle, foot, pole):
        hip, knee, end = (AT[f"{side} {n}"] for n in ("Thigh", "Calf", "Foot"))
        rest = self.joints
        first, second = np.linalg.norm(rest[knee] - rest[hip]), np.linalg.norm(rest[end] - rest[knee])
        middle, stop, out = self.bend(joints[hip], ankle, first, second, np.asarray(pole, float))
        ahead = np.array([0, 0, 1.0])
        moved[hip] = turn(rest[knee] - rest[hip], ahead, middle - joints[hip], out)
        moved[knee] = turn(rest[end] - rest[knee], ahead, stop - middle, out)
        moved[end] = moved[end + 1] = foot

    def hand(self, side, ahead, thumb):
        index, middle, little = self.finger[side]
        wrist = self.joints[AT[f"{side} Hand"]]
        return turn(middle - wrist, index - little, np.asarray(ahead, float), np.asarray(thumb, float))

    def palm(self, side):
        return (self.finger[side][1] - self.joints[AT[f"{side} Hand"]]) * 0.92

    def reach(self, moved, joints, side, grip, ahead, thumb, pole):
        """Puts the palm on `grip`, fingers pointing `ahead` and the thumb towards `thumb`."""
        upper, fore, end = (AT[f"{side} {n}"] for n in ("UpperArm", "Forearm", "Hand"))
        rest = self.joints
        moved[end] = self.hand(side, ahead, thumb)
        wrist = np.asarray(grip, float) - spun(moved[end], self.palm(side))
        first, second = np.linalg.norm(rest[fore] - rest[upper]), np.linalg.norm(rest[end] - rest[fore])
        middle, stop, out = self.bend(joints[upper], wrist, first, second, np.asarray(pole, float))
        index, _, little = self.finger[side]
        moved[upper] = turn(rest[fore] - rest[upper], np.array([0, 0, -1.0]), middle - joints[upper], out)
        twist = spun(moved[end], index - little)
        moved[fore] = turn(rest[end] - rest[fore], index - little, stop - middle, twist)

    def clip(self, rows, fps, stride=0.0):
        return Clip([times(m, self.rest) for m, _ in rows], [p for _, p in rows], fps, stride)


def still():
    return np.tile([0, 0, 0, 1.0], (len(BONES), 1))


def upright(lean, neck=0.35, head=0.0):
    moved = still()
    for bone, share in (
        ("Pelvis", 0.5),
        ("Spine", 0.8),
        ("Spine1", 1),
        ("Spine2", 1.1),
        ("Neck", neck),
        ("Head", head),
    ):
        moved[AT[bone]] = about((1, 0, 0), lean * share)
    for side in "LR":
        moved[AT[f"{side} Clavicle"]] = moved[AT["Spine2"]]
    return moved


def turning(rows):
    return 2 * np.pi * np.arange(rows) / rows


def pedalling(person, seat, scale=1.0, rows=24, ride=RIDE):
    """One turn of the cranks on an upright bike of the rider's own size; `seat` is the hip's height over the saddle."""
    out = []
    saddle, bracket = np.array(ride["seat"]) * scale, np.array(ride["bracket"]) * scale
    for phase in turning(rows):
        moved = upright(np.radians(12))
        pelvis = saddle + [0.012 * scale * np.sin(phase), seat, 0]
        joints = person.follow(moved, pelvis)
        for side, sign, at in (("L", 1, phase), ("R", -1, phase + np.pi)):
            pedal = bracket + np.array([0, np.cos(at), np.sin(at)]) * ride["crank"] * scale
            pedal += [sign * ride["tread"] * scale, 0.012, 0]
            foot = times(about((1, 0, 0), np.radians(13 - 11 * np.sin(at - 0.5))), about((0, 1, 0), sign * 0.12))
            ankle, ball = person.joints[AT[f"{side} Foot"]], person.joints[AT[f"{side} Toe0"]].copy()
            ball[1] = 0
            person.step(moved, joints, side, pedal - spun(foot, ball - ankle), foot, (sign * 0.1, 0.25, 1))
            grip = np.array(ride["grip"]) * scale * [sign, 1, 1]
            person.reach(moved, joints, side, grip, (sign * 0.1, -0.3, 1), (-sign, 0.05, -0.1), (sign * 0.6, -1, -0.35))
        out.append((moved, pelvis))
    return person.clip(out, 0)


CHAIR = {
    "seat": 0.5,
    "hub": (0.33, 0.305, -0.04),
    "wheel": 0.305,
    "rim": 0.258,
    "rest": (0.085, 0.115, 0.4),
    "back": -0.06,
}
SPOKES = 12
PUSH = 7 * 2 * np.pi / SPOKES


def seated(person, moved, seat):
    """Legs of someone in the chair: hips on the cushion, feet on the plate."""
    pelvis = np.array([0, CHAIR["seat"] + seat, CHAIR["back"]])
    joints = person.follow(moved, pelvis)
    for side, sign in (("L", 1), ("R", -1)):
        sole = person.joints[AT[f"{side} Foot"]] * [0, 1, 0]
        foot = times(about((1, 0, 0), np.radians(-7)), about((0, 1, 0), sign * 0.08))
        ankle = np.array(CHAIR["rest"]) * [sign, 1, 1] + sole
        person.step(moved, joints, side, ankle, foot, (sign * 0.05, 1, 0.6))
    return pelvis, joints


def wheels(turned):
    spin = about((1, 0, 0), turned)
    hub, caster = np.array(CHAIR["hub"]), np.array([0.215, 0.06, 0.15])
    out = [np.array([0, 0, 0, 1.0, 0, 0, 0])]
    for centre, q in ((hub, spin), (caster, about((1, 0, 0), turned * 5))):
        for sign in (1, -1):
            at = centre * [sign, 1, 1]
            out.append(np.concatenate([q, at - spun(q, at)]))
    return out


def pushing(person, seat, rows=30, held=0.4):
    """One push of the wheels: hold the rim while it turns, let go in front, swing back."""
    out, extra = [], []
    start, travel = np.radians(-28), PUSH * held
    for k in range(rows):
        t = k / rows
        swing = (t - held) / (1 - held)
        ease = swing * swing * (3 - 2 * swing)
        at = start + travel * (t / held if t < held else 1 - ease)
        lift = 0 if t < held else np.sin(np.pi * swing)
        moved = upright(
            np.radians(9 + 7 * np.sin(2 * np.pi * (t / held * 0.5 if t < held else 0.5 + swing * 0.5) - 0.6))
        )
        pelvis, joints = seated(person, moved, seat)
        hub = np.array(CHAIR["hub"])
        rim = CHAIR["rim"] + 0.012 - 0.03 * lift
        for side, sign in (("L", 1), ("R", -1)):
            grip = (hub + [0.035 + 0.05 * lift, rim * np.cos(at), rim * np.sin(at)]) * [sign, 1, 1]
            ahead = (-sign * 0.15, -np.sin(at) - 0.75, np.cos(at) * 0.8)
            person.reach(moved, joints, side, grip, ahead, (-sign * 0.8, 0.5, 0.5), (sign * 0.75, 0.1, -1))
        out.append((moved, pelvis))
        extra.append(wheels(PUSH * t))
    clip = person.clip(out, 0, PUSH * CHAIR["wheel"])
    clip.extra = np.array([*extra, wheels(PUSH)])
    return clip


def resting(person, seat, base):
    """The seated idle clip, but in the chair, hands on the lap."""
    out, extra = [], []
    for turns in base.turns:
        moved = times(turns, back(person.rest))
        pelvis, _ = seated(person, moved, seat)
        out.append((moved, pelvis))
        extra.append(wheels(0))
    clip = person.clip(out, base.fps)
    clip.extra = np.array([*extra, extra[0]])
    return clip


CANE = 1.32


def stick(grip, tip):
    ahead = unit(np.asarray(tip) - grip)
    q = turn(np.array([0, 0, 1.0]), np.array([0, 1.0, 0]), ahead, np.array([0, 1.0, 0.2]))
    return [np.concatenate([q, grip])]


def with_cane(person, base, pelvis, moving):
    """Holds the long cane in front; walking, the tip swings to the side of the foot behind."""
    out, extra = [], []
    toe = AT["L Toe0"], AT["R Toe0"]
    tracks = []
    for turns, at in zip(base.turns, pelvis, strict=True):
        joints = person.follow(times(turns, back(person.rest)), at)
        tracks.append(joints[toe[0], 2] - joints[toe[1], 2])
    ahead = np.array(tracks)
    side = -np.fft.irfft(np.fft.rfft(ahead) * (np.arange(len(ahead) // 2 + 1) == 1), len(ahead))
    side /= max(abs(side).max(), 1e-6)
    size = person.joints[AT["Head"]][1] / 1.6
    for k, (turns, at) in enumerate(zip(base.turns, pelvis, strict=True)):
        moved = times(turns, back(person.rest))
        joints = person.follow(moved, at)
        if moving:
            grip = np.array([-0.03 + 0.035 * side[k], 1.0 * size, at[2] + 0.36])
            reach = np.sqrt(CANE**2 - grip[1] ** 2 - (0.42 * side[k]) ** 2)
            tip = np.array([0.42 * side[k], 0.012, grip[2] + reach])
        else:
            grip = np.array([-0.2, 1.2 * size, at[2] + 0.3])
            tip = np.array([-0.2, 0.012, grip[2] + np.sqrt(CANE**2 - grip[1] ** 2)])
        way = unit(tip - grip)
        person.reach(moved, joints, "R", grip, way + [0, 0, 0.15], (0.25, 1, 0.3), (-0.6, -1, -0.5))
        out.append((moved, at))
        extra.append(stick(grip, tip))
    clip = person.clip(out, base.fps, base.stride)
    clip.extra = np.array([*extra, extra[0]])
    return clip


def holding(person, base, pelvis):
    """Standing in a tram with one hand on a strap."""
    out = []
    size = person.joints[AT["Head"]][1] / 1.6
    for turns, at in zip(base.turns, pelvis, strict=True):
        moved = times(turns, back(person.rest))
        joints = person.follow(moved, at)
        person.reach(moved, joints, "R", (-0.2, 1.84 * size, 0.16), (0, 1, 0.25), (0.6, 0, -0.6), (-1, -0.3, 0.35))
        out.append((moved, at))
    return person.clip(out, base.fps)
