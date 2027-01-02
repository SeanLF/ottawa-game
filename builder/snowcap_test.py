import numpy as np

import snowcap


def plate(x, z, y, thick=0.04):
    a = np.array(
        [[sx * x / 2, y - (sy < 0) * thick, sz * z / 2] for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)], float
    )
    quads = ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))
    return a, np.array([t for q in quads for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))])


def both(*parts):
    at = []
    tri = []
    n = 0
    for a, t in parts:
        at.append(a)
        tri.append(t + n)
        n += len(a)
    return np.concatenate(at), np.concatenate(tri)


def test_a_seat_carries_a_cushion_that_ends_at_its_rim():
    p, m, rise, t = snowcap.cap(*plate(1.8, 0.45, 0.45), 0.09)
    assert 0.08 < rise[:, 1].max() < 0.17 and rise[:, 1].min() < 0.05
    assert (
        abs(p[:, 0]).max() <= 0.93 and abs(p[:, 2]).max() <= 0.26 and np.allclose(p[:, 1] - rise[:, 1], 0.45, atol=0.01)
    )


def test_snow_lies_on_the_roof_and_not_on_the_seat_below_it():
    p, m, rise, t = snowcap.cap(*both(plate(1.8, 0.45, 0.45), plate(2.2, 0.9, 2.4)), 0.1)
    assert (p[:, 1] > 2.3).all()


def test_a_steep_side_stays_bare():
    a, t = plate(1.8, 0.45, 1.0)
    s = np.sin(1.2)
    c = np.cos(1.2)
    a = np.c_[a[:, 0], 1 + (a[:, 1] - 1) * c - a[:, 2] * s, (a[:, 1] - 1) * s + a[:, 2] * c]
    made = snowcap.cap(a, t, 0.1)
    assert made is None or np.ptp(made[0][:, 2]) < 0.1
