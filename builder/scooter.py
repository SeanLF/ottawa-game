import json

import numpy as np

from folk import AX, PAGE
from horse import arm
from me import about
from monowheel import Body, skeleton

NAME, LEANS, MOST, KICK, FPS = "me-scooter", 7, 14, 28, 24
DECK, BAR = 11.0, np.array([21.0, 40.0, 103.0])
smooth = lambda u: u * u * (3 - 2 * u)


def standing(body, lean, kick=None):
    """Left foot on the deck; the right one rests behind it or, in a kick, reaches ahead, pushes along the ground and swings back."""
    b = body()
    swing = 0.0 if kick is None else np.sin(2 * np.pi * (kick - 0.12))
    bent = 0.0 if kick is None else 0.5 - 0.5 * np.cos(2 * np.pi * min(1, kick / 0.62))
    for bone, turn in (
        ("pelvis", 7 + 9 * bent),
        ("spine_01", 3 + 4 * bent),
        ("spine_02", 2 + 2 * bent),
        ("neck_01", -4 - 6 * bent),
        ("head", -5 - 6 * bent),
    ):
        b.spin(bone, about("x", -turn))
    b.spin("pelvis", about("z", 0 if kick is None else -7 * swing))
    hips = np.array([0.0, -9 + 5 * bent, DECK + 88 - 9 * bent])
    foot = lambda s: b.rt[b.at(f"foot_{s}")][2]
    b.t += hips + [np.tan(np.radians(lean)) * -20, 0, 0] - (b.spot("thigh_l") + b.spot("thigh_r")) / 2
    b.leg("l", np.array([2.0, 7.0, DECK + foot("l")]), [0.25, 1.0, 0.1], about("z", -6))
    if kick is None:
        b.leg("r", np.array([-3.0, -24.0, DECK + foot("r")]), [-0.55, 1.0, 0.1], about("z", 34))
    else:
        down, up = 0.42, (kick - 0.42) / 0.58
        if kick < down:
            k = kick / down
            y, z, toe = 24 - 82 * k, 0.0, -42 * smooth(max(0, (k - 0.6) / 0.4))
            z = 9 * smooth(max(0, (k - 0.6) / 0.4))
        else:
            y, z, toe = (
                -58 + 82 * smooth(up),
                9 * (1 - up) ** 2 + 15 * np.sin(np.pi * up),
                -42 * (1 - smooth(min(1, up * 1.6))) + 9 * np.sin(np.pi * up),
            )
        b.leg(
            "r",
            np.array([-15.0 - 5.0 * smooth(np.clip((8 - y) / 40, 0, 1)), y, z + foot("r")]),
            [-0.12, 1.0, 0.1],
            about("x", toe),
        )
    for side, sign in (("l", 1), ("r", -1)):
        arm(b, side, sign, BAR * [sign, 1, 1] + [0, -8, 4])
    b.r = about("z", -90) @ b.r
    b.t = b.t @ about("z", -90).T
    return b


def main():
    names, parents, kept, rest, start = skeleton()
    order = [names.index(k) for k in kept]
    body = lambda: Body(names, parents, rest, start)

    def cells(b):
        m = b.r @ np.swapaxes(rest[0], 1, 2)
        s = b.t - np.einsum("bij,bj->bi", m, rest[1])
        m = AX @ m @ AX.T
        return np.concatenate([m, (s @ AX.T / 100)[:, :, None]], 2)[order]

    table = [cells(standing(body, lean)) for lean in np.linspace(-MOST, MOST, LEANS)] + [
        cells(standing(body, 0, k / KICK)) for k in range(KICK)
    ]
    (PAGE / f"{NAME}.bones").write_bytes(np.array(table, "<f2").reshape(len(table), -1).tobytes())
    (PAGE / f"{NAME}.json").write_text(
        json.dumps(
            {
                "id": "me",
                "poses": NAME,
                "bones": len(kept),
                "frames": len(table),
                "leans": LEANS,
                "kick": [LEANS, KICK, FPS, 2.6],
            }
        )
    )
    print(len(table), "frames")


if __name__ == "__main__":
    main()
