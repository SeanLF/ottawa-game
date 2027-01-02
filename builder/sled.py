import json

import numpy as np

from folk import AX, PAGE
from monowheel import Body, skeleton
from skate import posed, smooth

NAME, KICK, RIDE = "me-sled", 28, 24
SIDE, BOW = 23, (17, 34, 101)


def held(body, hips, pitch, lean, feet, back=0.0):
    """He stands on the runners behind the bow with both hands on it; `lean` is -1 to 1, to the inside of a curve."""
    hand = {"l": BOW, "r": BOW}
    return posed(body, hips, pitch, 11 * lean, -5 * lean, feet, hand, (-9 * lean, back))


def feet(l=(SIDE, 3, 0, 4, 0), r=(SIDE, -3, 0, 4, 0)):
    return {"l": l, "r": r}


def ride(body, k):
    a = 2 * np.pi * k
    return held(body, 79 + 1.4 * np.sin(2 * a), 20 + 1.5 * np.sin(2 * a + 0.8), 0.08 * np.sin(a), feet(), -4)


def curve(body, t):
    return held(body, 73 - 3 * abs(t), 24, t, feet(), -4)


def kick(body, at):
    """The left foot stays on its runner, the right one swings ahead beside it and shoves the snow back."""
    if at < 0.42:
        k = smooth(at / 0.42)
        foot = (SIDE - 9, 17 - 58 * k, -8 + 2 * (k > 0.9), 3, 22 * k)
    else:
        k = (at - 0.42) / 0.58
        foot = (
            SIDE - 9,
            -41 + 58 * smooth(k),
            -8 + 17 * np.sin(np.pi * k) ** 0.8,
            3,
            22 * (1 - smooth(min(1, k * 1.6))) + 12 * np.sin(np.pi * k),
        )
    low = 0.5 - 0.5 * np.cos(2 * np.pi * (at - 0.05))
    return held(body, 80 - 6 * low, 26 + 6 * low, -0.25, feet(r=foot), -3)


def brake(body):
    return held(body, 70, 3, 0, feet(r=(4, 0, -5, 0, -8)), -21)


def stand(body, k):
    a = 2 * np.pi * k
    return held(body, 86 + 0.4 * np.sin(a), 9 + np.sin(a), 0.1 * np.sin(a), feet(), -2)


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
        ("stand", [stand(body, k / RIDE) for k in range(RIDE)], (6, 0)),
        ("ride", [ride(body, k / RIDE) for k in range(RIDE)], (16, 0)),
        ("curve", [curve(body, t) for t in (-1, 0, 1)], (0, 0)),
        ("kick", [kick(body, k / KICK) for k in range(KICK)], (24, 0)),
        ("brake", [brake(body)], (1, 0)),
    ):
        acts[name] = [len(poses), len(made), *own]
        poses += [cells(b) for b in made]
    (PAGE / f"{NAME}.bones").write_bytes(np.array(poses, "<f2").reshape(len(poses), -1).tobytes())
    (PAGE / f"{NAME}.json").write_text(
        json.dumps({"id": "me", "poses": NAME, "bones": len(kept), "frames": len(poses), "acts": acts})
    )
    print(len(poses), "frames", acts)


if __name__ == "__main__":
    main()
