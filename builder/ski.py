import json

import numpy as np

from folk import AX, PAGE
from monowheel import Body, skeleton
from skate import posed, smooth

NAME, STRIDE, HERRING, IDLE, POLE, BALL = "me-ski", 32, 26, 24, 128.0, 13.0
rad = np.radians


def ski(side, ahead, up=0.0, heel=0.0, out=0.0, nose=0.0):
    """One ski by the ball of its foot; `heel` is how far the heel has come off it. Gives the foot for the body and the ski for the drawer."""
    return (side, ahead - BALL * (np.cos(rad(heel)) - 1), up + 1.6 * BALL * np.sin(rad(heel)), out, heel), [
        side,
        ahead + BALL,
        up,
        out,
        nose,
    ]


def pole(hand, lift=0.0, wide=6.0, back=None):
    """From the hand to the tip: on the snow behind him while it pushes, `lift` off it on the way ahead."""
    side, ahead, up = hand
    down = up - lift
    reach = np.sqrt(max(0, POLE**2 - down**2 - wide**2))
    return (
        [side, ahead, up, side + wide, ahead - reach, lift]
        if back is None
        else [side, ahead, up, side + back[0], ahead + back[1], up + back[2]]
    )


def leg(at):
    """It glides from ahead of him to under him, kicks back with the heel up and swings ahead just above the track."""
    at %= 1
    if at < 0.5:
        k = at / 0.5
        return ski(9, 34 - 32 * k**1.3)
    if at < 0.68:
        k = (at - 0.5) / 0.18
        return ski(9, 2 - 50 * smooth(k), 0, 46 * smooth(k))
    k = (at - 0.68) / 0.32
    return ski(
        9,
        -48 + 82 * smooth(k),
        7 * np.sin(np.pi * k) * (1 - k * 0.4),
        46 * (1 - smooth(min(1, k * 1.5))),
        0,
        5 * np.sin(np.pi * k),
    )


def arm(at):
    at %= 1
    if at < 0.55:
        k = at / 0.55
        e = smooth(k) * 0.45 + k * 0.55
        hand = (27, 47 - 82 * e, 117 - 34 * np.sin(np.pi * 0.62 * k))
        return hand, pole(hand)
    k = (at - 0.55) / 0.45
    e = smooth(k)
    hand = (27, -35 + 82 * e, 85.5 + 31.5 * e + 4 * np.sin(np.pi * k))
    return hand, pole(hand, 9 * np.sin(np.pi * k))


def stride(body, at):
    legs, arms = {"l": leg(at), "r": leg(at + 0.5)}, {"l": arm(at + 0.5), "r": arm(at)}
    low = 0.5 - 0.5 * np.cos(4 * np.pi * (at - 0.02))
    swing = np.sin(2 * np.pi * (at + 0.15))
    return (
        posed(
            body,
            82 - 5 * low,
            25 + 5 * low,
            3 * np.cos(2 * np.pi * (at - 0.25)),
            9 * swing,
            {s: v[0] for s, v in legs.items()},
            {s: v[0] for s, v in arms.items()},
        ),
        legs,
        arms,
    )


def climb(body, at):
    """Herringbone: tips wide apart, from inner edge to inner edge, each pole behind its own ski."""

    def one(p):
        p %= 1
        if p < 0.56:
            k = p / 0.56
            return ski(24, 26 - 52 * k, 0, 12 * k, 29)
        k = (p - 0.56) / 0.44
        return ski(24, -26 + 52 * smooth(k), 13 * np.sin(np.pi * k), 12 * (1 - k), 29, 9 * np.sin(np.pi * k))

    def hand(p):
        p %= 1
        if p < 0.56:
            k = p / 0.56
            h = (36, 30 - 42 * k, 110 - 16 * k)
            return h, pole(h, 0, 16)
        k = (p - 0.56) / 0.44
        h = (36, -12 + 42 * smooth(k), 94 + 16 * smooth(k))
        return h, pole(h, 11 * np.sin(np.pi * k), 16)

    legs, arms = {"l": one(at), "r": one(at + 0.5)}, {"l": hand(at + 0.5), "r": hand(at)}
    return (
        posed(
            body,
            80,
            23,
            -6 * np.cos(2 * np.pi * (at - 0.2)),
            5 * np.sin(2 * np.pi * at),
            {s: v[0] for s, v in legs.items()},
            {s: v[0] for s, v in arms.items()},
            (-5 * np.cos(2 * np.pi * (at - 0.2)), 0),
        ),
        legs,
        arms,
    )


def still(body, hips, pitch, turn, legs, hands, back, shift=(0, 0)):
    arms = {s: (hands[s], pole(hands[s], back=back) if back else pole(hands[s], 0, 9)) for s in "lr"}
    return (
        posed(
            body,
            hips,
            pitch,
            5 * turn,
            7 * turn,
            {s: v[0] for s, v in legs.items()},
            {s: v[0] for s, v in arms.items()},
            shift,
        ),
        legs,
        arms,
    )


def down(body, turn):
    return still(
        body,
        66,
        38,
        turn,
        {"l": ski(11, 6 * max(0, turn) + 2), "r": ski(11, 6 * max(0, -turn) + 2)},
        {"l": (22, 36, 92 + 5 * turn), "r": (22, 36, 92 - 5 * turn)},
        (9, -112, -26),
    )


def glide(body, turn):
    return still(
        body,
        77,
        20,
        turn,
        {"l": ski(10, 7 * max(0, turn) + 3), "r": ski(10, 7 * max(0, -turn) + 1)},
        {"l": (30, 20, 92), "r": (30, 20, 92)},
        (12, -88, -78),
    )


def plough(body):
    return still(
        body,
        68,
        17,
        0,
        {"l": ski(27, 4, 0, 0, -17), "r": ski(27, 4, 0, 0, -17)},
        {"l": (36, 27, 92), "r": (36, 27, 92)},
        (15, -96, -58),
    )


def stand(body, k):
    a = 2 * np.pi * k
    return still(
        body,
        86 + 0.4 * np.sin(a),
        5 + np.sin(a),
        0,
        {"l": ski(10, 2), "r": ski(10, -5)},
        {"l": (32, 22, 109), "r": (32, 20, 109)},
        (5, 6, -108.6),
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

    poses, acts, gear = [], {}, []
    for name, made, own in (
        ("stride", [stride(body, k / STRIDE) for k in range(STRIDE)], (24, 0)),
        ("climb", [climb(body, k / HERRING) for k in range(HERRING)], (24, 0)),
        ("stand", [stand(body, k / IDLE) for k in range(IDLE)], (6, 0)),
        ("glide", [glide(body, t) for t in (-1, 0, 1)], (0, 0)),
        ("down", [down(body, t) for t in (-1, 0, 1)], (0, 0)),
        ("plough", [plough(body)], (1, 0)),
    ):
        acts[name] = [len(poses), len(made), *own]
        for b, legs, arms in made:
            poses.append(cells(b))
            gear.append(
                [
                    [
                        round(float(v) / 100, 3) if k not in (3, 4) else round(float(rad(v)), 3)
                        for k, v in enumerate(legs[s][1])
                    ]
                    + [round(float(v) / 100, 3) for v in arms[s][1]]
                    for s in "lr"
                ]
            )
    (PAGE / f"{NAME}.bones").write_bytes(np.array(poses, "<f2").reshape(len(poses), -1).tobytes())
    (PAGE / f"{NAME}.json").write_text(
        json.dumps(
            {"id": "me", "poses": NAME, "bones": len(kept), "frames": len(poses), "acts": acts, "gear": gear},
            separators=(",", ":"),
        )
    )
    print(len(poses), "frames", acts, gear[0])


if __name__ == "__main__":
    main()
