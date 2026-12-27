"""The horse's tricks, keyed on the rig that its gaits were made with, and its rider with it. Writes the old takes and the new ones together: horse-tricks-2.* in the folder that is given."""

import json
import sys
from pathlib import Path

import numpy as np

GROW = Path(__file__).resolve().parents[2] / "builder"
sys.path.insert(0, str(GROW))
from folk import AX, PAGE
from horse import SEAT, Horse, rider, smooth, tailed, wave
from horse_rig import NAMES, rig
from monowheel import Body, skeleton

NAME, FPS = "horse-tricks-2", 24
LEGS = {"hoof_r": 0.72, "hoof_l": 0.67, "heel_r": -0.84, "heel_l": -0.70}


def keys(t, rows):
    """Smooth from key to key: each row is a moment and what holds then."""
    at = np.array([r[0] for r in rows])
    k = int(np.clip(np.searchsorted(at, t, "right") - 1, 0, len(rows) - 2))
    u = smooth(np.clip((t - at[k]) / (at[k + 1] - at[k]), 0, 1))
    return np.array(rows[k][1:], float) * (1 - u) + np.array(rows[k + 1][1:], float) * u


# seconds: how far the trunk tips, how far the hips come forward and sink, how much the fore legs fold, neck
REAR = [
    (0, 0, 0, 0, 0, 9),
    (0.28, -5, 0.03, 0.05, 0, 16),
    (0.8, 46, 0.10, 0.10, 1, -8),
    (1.05, 52, 0.12, 0.08, 1, -14),
    (1.55, 49, 0.11, 0.09, 1, -10),
    (2.0, 10, 0.05, 0.06, 0.25, 4),
    (2.2, -3, 0.02, 0.05, 0, 14),
    (2.5, 0, 0, 0, 0, 9),
]


def stood(h):
    turn, glide = {}, {}
    root = np.array([0, 0.022, 0])
    turn["spine"] = turn["pelvis"] = -1.0
    for foot, x in LEGS.items():
        h.leg(turn, root, foot, np.array([x, 0, h.sole[foot][2]]), 0, 1 if foot.startswith("hoof") else 12, glide)
    return turn, h.chain({**turn, **{n: 0 for n in NAMES if n not in turn}}, root, glide)[1]


def rears(h, t):
    tip, ahead, sinks, folds, neck = keys(t, REAR)
    still, stands = stood(h)
    up = np.clip(tip / 50, 0, 1)
    turn, glide = {}, {}
    turn["spine"], turn["pelvis"] = -1.0 + tip, -1.0 + tip * 0.86
    R, P = h.chain({**{n: 0 for n in NAMES}, **turn}, np.zeros(3))
    hip = (stands["thigh_l"] + stands["thigh_r"]) / 2 + [ahead * 0.4 - 0.10 * up, -sinks - 0.05 * up, 0]
    root = hip - (P["thigh_l"] + P["thigh_r"]) / 2
    root[2] = 0
    h.carriage(turn, neck, (40 + 26 * up, 80, 92), 6 * wave(t * 0.8) * up)
    for n in ("neck", "crest", "head"):
        turn[n] = turn[n] + tip * {"neck": 0.62, "crest": 0.5, "head": 0.34}[n]
    miss = []
    for foot, x in LEGS.items():
        side = h.sole[foot][2]
        if foot.startswith("heel"):
            miss.append(
                h.leg(turn, root, foot, np.array([x + 0.05 * up, 0, side * (1 + 0.12 * up)]), 0, 12 + 16 * up, glide)
            )
            continue
        s = foot[-1]
        paw = wave(t * 1.55 + (0 if s == "r" else 0.45)) * folds
        free = {
            f"arm_{s}": still[f"arm_{s}"] + tip * 0.92 + 10 * folds + 5 * paw,
            f"fore_{s}": still[f"fore_{s}"] + tip * 0.92 + (34 if s == "r" else 22) * folds + 20 * paw,
            f"shin_{s}": still[f"shin_{s}"] + tip * 0.7 - (74 if s == "r" else 58) * folds + 30 * paw,
            f"hoof_{s}": still[f"hoof_{s}"] + tip * 0.6 - (92 if s == "r" else 76) * folds + 30 * paw,
        }
        hold = dict(turn)
        miss_low = h.leg(hold, root, foot, np.array([x, 0, side]), 0, 1 + tip * 0.35, {})
        share = smooth(np.clip((tip - 3) / 15, 0, 1))
        for n in free:
            turn[n] = hold[n] * (1 - share) + free[n] * share
        if share == 0:
            miss.append(miss_low)
    R, P = h.chain(turn, root, glide)
    return h.cells(R, P), max(miss), {"lean": -1.0 + tip * 0.36 + 3, "head": -tip * 0.12 + 2}


# seconds: how far the rump is up, how far the chest sinks, how much the hind legs are folded under it, how much they kick out behind, neck
BUCK = [
    (0, 0, 0, 0, 0, 9),
    (0.2, -4, 0.04, 0, 0, 14),
    (0.42, 21, 0.05, 1, 0, -20),
    (0.58, 29, 0.05, 0.1, 1, -26),
    (0.7, 24, 0.05, 0.3, 0.8, -22),
    (0.92, 3, 0.05, 0, 0, -4),
    (1.08, 17, 0.05, 1, 0, -16),
    (1.2, 21, 0.04, 0.1, 0.8, -20),
    (1.44, 0, 0.03, 0, 0, 6),
    (1.7, 0, 0, 0, 0, 9),
]
UNDER, BEHIND = np.array([0.02, -0.86]), np.array([-1.34, -0.3])


def bucks(h, t):
    tip, sinks, _, _, neck = keys(t, BUCK)
    still, stands = stood(h)
    turn, glide = {}, {}
    turn["spine"], turn["pelvis"] = -1.0 - tip * 0.92, -1.0 - tip * 1.08
    R, P = h.chain({**{n: 0 for n in NAMES}, **turn}, np.zeros(3))
    chest = (stands["arm_l"] + stands["arm_r"]) / 2 + [-0.05 * np.clip(tip / 29, 0, 1), -sinks, 0]
    root = chest - (P["arm_l"] + P["arm_r"]) / 2
    root[2] = 0
    h.carriage(turn, neck, (40 + 30 * np.clip(tip / 29, 0, 1), 80, 92), 9 * wave(t * 1.1))
    for n in ("neck", "crest", "head"):
        turn[n] = turn[n] - tip * {"neck": 0.35, "crest": 0.2, "head": 0.1}[n]
    R, P = h.chain({**{n: 0 for n in NAMES}, **turn}, root)
    miss = []
    for foot, x in LEGS.items():
        side = h.sole[foot][2]
        if foot.startswith("hoof"):
            miss.append(h.leg(turn, root, foot, np.array([x, 0, side]), 0, 1 - tip * 0.3, glide))
            continue
        _, _, folds, kicks, _ = keys(max(0, t - (0.035 if foot.endswith("l") else 0)), BUCK)
        hip = P[f"thigh_{foot[-1]}"]
        free = min(1, folds + kicks)
        air = hip[:2] + (UNDER * folds + BEHIND * kicks) / max(1e-6, folds + kicks)
        sole = np.array([x, 0]) * (1 - free) + air * free
        far = h.leg(
            turn,
            root,
            foot,
            np.array([sole[0], max(0, sole[1]), side]),
            -78 * kicks + 26 * folds,
            12 - 58 * kicks + 14 * folds,
            glide,
        )
        if free == 0:
            miss.append(far)
    R, P = h.chain(turn, root, glide)
    return h.cells(R, P), max(miss), {"lean": -1.0 - tip * 0.22, "head": 2 + tip * 0.2}


TAKES = {"rear": (2.5, rears), "buck": (1.7, bucks)}


def main(to):
    horse = Horse(tailed(rig()))
    names, parents, kept, rest, start = skeleton()
    order = [names.index(k) for k in kept]

    def cells(b):
        m = b.r @ np.swapaxes(rest[0], 1, 2)
        s = b.t - np.einsum("bij,bj->bi", m, rest[1])
        m = AX @ m @ AX.T
        return np.concatenate([m, (s @ AX.T / 100)[:, :, None]], 2)[order]

    about = json.loads((PAGE / "horse.json").read_text())
    frames, people, worst = [], [], {}
    for act, (long, take) in TAKES.items():
        count = round(long * FPS)
        about["acts"][act] = [about["frames"] + len(frames), count, FPS, 0]
        for k in range(count):
            c, miss, him = take(horse, k / FPS)
            worst[act] = max(worst.get(act, 0), miss)
            frames.append(c)
            people.append(
                cells(
                    rider(
                        lambda: Body(names, parents, rest, start),
                        c[0],
                        c[0][:, :3] @ SEAT + c[0][:, 3] + [0, 0.115, 0],
                        him["lean"],
                        him["head"],
                    )
                )
            )
    about |= {"frames": about["frames"] + len(frames), "rider": about["rider"] | {"poses": f"me-{NAME}"}, "poses": NAME}
    to.mkdir(parents=True, exist_ok=True)
    for name, had, new in ((NAME, "horse", frames), (f"me-{NAME}", "me-horse", people)):
        (to / f"{name}.bones").write_bytes(
            (PAGE / f"{had}.bones").read_bytes() + np.array(new, "<f2").reshape(len(new), -1).tobytes()
        )
    (to / f"{NAME}.json").write_text(json.dumps(about))
    print(
        {a: r for a, r in about["acts"].items() if a in TAKES},
        "out of reach by cm",
        {a: round(float(m), 1) for a, m in worst.items()},
    )


if __name__ == "__main__":
    main(Path(sys.argv[1]))
