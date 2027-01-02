import json

import numpy as np

from folk import AX, PAGE
from monowheel import Body, skeleton
from skate import posed

NAME, IDLE = "me-snowmobile", 24


def sat(body, hips, pitch, turn, hang, bob=0.0):
    """Astride the seat, boots on the boards, hands on the bar; `turn` is how far the bar is over, `hang` how far he leans out to the inside."""
    feet = {s: (27, 27, 22, 8, -6) for s in "lr"}
    hands = {"l": (34, 35 - 9 * turn, 105 + bob), "r": (34, 35 + 9 * turn, 105 + bob)}
    return posed(body, hips, pitch, 13 * hang, -7 * hang, feet, hands, (-13 * hang, -14))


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
    wave = lambda k: np.sin(2 * np.pi * k / IDLE)
    for name, made, own in (
        ("stand", [sat(body, 66 + 0.3 * wave(k), 7 + 1.2 * wave(k), 0, 0) for k in range(IDLE)], (6, 0)),
        ("curve", [sat(body, 66, 19, t, t) for t in (-1, 0, 1)], (0, 0)),
        ("up", [sat(body, 77, 30, t, t) for t in (-1, 0, 1)], (0, 0)),
    ):
        acts[name] = [len(poses), len(made), *own]
        poses += [cells(b) for b in made]
    (PAGE / f"{NAME}.bones").write_bytes(np.array(poses, "<f2").reshape(len(poses), -1).tobytes())
    (PAGE / f"{NAME}.json").write_text(
        json.dumps(
            {
                "id": "me",
                "poses": NAME,
                "bones": len(kept),
                "frames": len(poses),
                "acts": acts,
                "head": kept.index("head"),
            }
        )
    )
    print(len(poses), "frames", acts)


if __name__ == "__main__":
    main()
