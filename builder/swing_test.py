import numpy as np
from mesh import Mesh
from solids import paint

import made  # noqa: F401
from made import _mesh
from shapes_swing import CHAIN, SEAT, swing


def points_of(mesh, colour):
    rows = np.concatenate([v for v, _ in Mesh().join(mesh).flat().values()])
    return rows[np.all(np.abs(rows[:, _mesh.TINT] - paint("painted_metal", colour)) < 1e-3, axis=1), :3]


def test_every_seat_end_touches_the_lower_end_of_its_chain():
    mesh = swing()
    chains, seats = points_of(mesh, CHAIN), points_of(mesh, SEAT)
    for at in (-0.95, 0.95):
        seat = seats[np.abs(seats[:, 0] - at) < 0.5]
        assert len(seat), f"no seat at {at}"
        for side in (-1, 1):
            chain = chains[(np.abs(chains[:, 0] - at) < 0.5) & (np.sign(chains[:, 0] - at) == side)]
            low = chain[chain[:, 1] < chain[:, 1].min() + 0.03]
            end = seat[np.sign(seat[:, 0] - at) == side]
            gap = np.linalg.norm(low[:, None] - end[None], axis=-1).min()
            assert gap < 0.035, f"chain {side} at {at} ends {gap:.2f} m from its seat"
