import json

import numpy as np

from folk import AX, PAGE
from horse import arm
from me import about
from monowheel import Body, skeleton

NAME, STRIDE, FPS, SPEED, WOBBLE, SLOW = "me-skate", 40, 24, 4.0, 24, 12
smooth = lambda u: (lambda c: c * c * (3 - 2 * c))(float(np.clip(u, 0, 1)))


def pushing(at):
    """One skate over a whole stride: it glides under the hips, pushes out to the side and back, then swings home over the ice. Centimetres to the side, ahead and up, then degrees out and toe down."""
    at %= 1
    if at < 0.36:
        k = at / 0.36
        return 6 + 4 * k, 7 - 7 * k, 0.0, 3 + 4 * k, 0.0
    if at < 0.6:
        k = smooth((at - 0.36) / 0.24)
        return 10 + 37 * k, -21 * k, 0.0, 7 + 15 * k, 7 * k
    k = (at - 0.6) / 0.4
    return (
        47 - 41 * smooth(k),
        -21 + 28 * smooth(k) - 12 * np.sin(np.pi * k),
        12 * np.sin(np.pi * k),
        22 - 19 * smooth(k),
        7 + 13 * np.sin(np.pi * k) - 7 * smooth(k),
    )


def posed(body, hips, pitch, roll, yaw, feet, hands, shift=(0.0, 0.0)):
    """`hips` is their height, `feet` side, ahead, up, out and toe of each skate, `hands` where each hand is: side, ahead, up."""
    b = body()
    for bone, share in (("pelvis", 0.42), ("spine_01", 0.2), ("spine_02", 0.2), ("spine_03", 0.18)):
        b.spin(bone, about("z", yaw * share) @ about("y", roll * share) @ about("x", -pitch * share))
    for bone in ("neck_01", "head"):
        b.spin(bone, about("z", -yaw * 0.5) @ about("y", -roll * 0.5) @ about("x", pitch * 0.4))
    b.t += np.array([shift[0], shift[1], hips]) - (b.spot("thigh_l") + b.spot("thigh_r")) / 2
    for side, sign in (("l", 1), ("r", -1)):
        out, ahead, up, turn, toe = feet[side]
        b.leg(
            side,
            np.array([out * sign, ahead, up + b.rt[b.at(f"foot_{side}")][2]]),
            [0.28 * sign, 1.0, 0.1],
            about("z", -turn * sign) @ about("x", -toe),
        )
        hand = hands[side]
        arm(b, side, sign, np.array([hand[0] * sign, hand[1], hand[2]], float))
    b.r = about("z", -90) @ b.r
    b.t = b.t @ about("z", -90).T
    return b


def stride(body, at):
    feet = {"l": pushing(at), "r": pushing(at + 0.5)}
    side = np.cos(2 * np.pi * (at - 0.22))
    swing = np.sin(2 * np.pi * (at - 0.3))
    low = 0.5 - 0.5 * np.cos(4 * np.pi * (at - 0.06))
    hand = lambda s: (25 - 9 * max(0, s) + 7 * max(0, -s), 13 + 27 * s, 93 + 9 * abs(s))
    return posed(body, 80 - 5.5 * low, 25, 7 * side, -7 * swing, feet, {"l": hand(swing), "r": hand(-swing)})


def glide(body, turn):
    return posed(
        body,
        78,
        17,
        3 * turn,
        9 * turn,
        {
            "l": (8, 7 * max(0, turn) * 2 + 3 - 8 * max(0, -turn), 0, 3, 0),
            "r": (8, 14 * max(0, -turn) - 3 - 5 * max(0, turn), 0, 3, 0),
        },
        {"l": (33, 13, 88 + 6 * turn), "r": (33, 11, 88 - 6 * turn)},
    )


def wobble(body, k):
    a = 2 * np.pi * k
    roll = 8 * np.sin(a)
    return posed(
        body,
        80,
        12 + 7 * np.sin(2 * a),
        roll,
        5 * np.cos(a),
        {"l": (14, 4 + 5 * np.sin(a), 0, 9, 0), "r": (14, -2 - 5 * np.sin(a), 0, 9, 0)},
        {"l": (54, 8 + 15 * np.cos(a), 112 + 19 * np.sin(a)), "r": (54, 8 - 15 * np.cos(a), 112 - 19 * np.sin(a))},
        (4 * np.sin(a), 0),
    )


def stop(body):
    """Both edges across the way he goes, which is to his right; the hips hang back to the left."""
    return posed(
        body,
        64,
        26,
        5,
        -24,
        {"l": (2, -5, 0, 0, 0), "r": (30, 9, 0, 0, 0)},
        {"l": (44, 14, 92), "r": (38, 30, 82)},
        (12, 0),
    )


def heel(body):
    return posed(
        body,
        73,
        20,
        0,
        0,
        {"l": (8, -9, 0, 3, 0), "r": (8, 33, 3.5, 0, -15)},
        {"l": (24, 34, 90), "r": (24, 34, 90)},
        (0, -5),
    )


def stand(body):
    return posed(
        body, 86, 4, 1, 0, {"l": (11, 2, 0, 12, 0), "r": (11, -4, 0, 16, 0)}, {"l": (27, 4, 84), "r": (27, 2, 84)}
    )


def main():
    names, parents, kept, rest, start = skeleton()
    order = [names.index(k) for k in kept]
    body = lambda: Body(names, parents, rest, start)

    def cells(b):
        m = b.r @ np.swapaxes(rest[0], 1, 2)
        s = b.t - np.einsum("bij,bj->bi", m, rest[1])
        m = AX @ m @ AX.T
        return np.concatenate([m, (s @ AX.T / 100)[:, :, None]], 2)[order]

    poses, acts = [], {}
    for name, made, own in (
        ("skate", [stride(body, k / STRIDE) for k in range(STRIDE)], (FPS, SPEED)),
        ("glide", [glide(body, t) for t in (-1, 0, 1)], (0, 0)),
        ("wobble", [wobble(body, k / WOBBLE) for k in range(WOBBLE)], (SLOW, 0)),
        ("stop", [stop(body)], (0, 0)),
        ("heel", [heel(body)], (0, 0)),
        ("stand", [stand(body)], (0, 0)),
    ):
        acts[name] = [len(poses), len(made), *own]
        poses += [cells(b) for b in made]
    feet = {
        s: {
            "bone": kept.index(f"foot_{s}"),
            "at": [round(float(v), 4) for v in rest[1][names.index(f"foot_{s}")] @ AX.T / 100],
        }
        for s in "lr"
    }
    (PAGE / f"{NAME}.bones").write_bytes(np.array(poses, "<f2").reshape(len(poses), -1).tobytes())
    (PAGE / f"{NAME}.json").write_text(
        json.dumps({"id": "me", "poses": NAME, "bones": len(kept), "frames": len(poses), "acts": acts, "feet": feet})
    )
    print(len(poses), "frames", acts, feet)


if __name__ == "__main__":
    main()
