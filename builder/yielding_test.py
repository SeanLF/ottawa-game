import numpy as np
import shapely

from streets import yielding


def street(y):
    s = np.arange(0, 101, 10.0)
    n = len(s)
    return {
        "s": s,
        "at": np.c_[s, np.full(n, float(y))],
        "normal": np.tile([0.0, 1.0], (n, 1)),
        "kerb": [np.full(n, 4.0), np.full(n, 4.0)],
        "free": [np.zeros(n, bool)] * 2,
        "place": np.zeros(n, int),
    }


ROAD = street(0)


def test_guessed_paving_stops_at_the_kerb_of_a_street_it_reaches_into():
    v = yielding([shapely.box(20, 3, 30, 20), shapely.box(60, -20, 64, 20)], [ROAD])
    u = shapely.union_all(v)
    assert (
        not u.intersects(shapely.box(0, -3.6, 100, 3.6)) and u.intersects(shapely.box(20, 3.7, 30, 4)) and len(v) == 3
    )


def test_a_mapped_sidewalk_gives_way_only_where_it_crosses():
    along, over = shapely.box(20, 2, 80, 5), shapely.box(60, -20, 64, 20)
    v = yielding([along, over], [ROAD], crossed=True)
    assert v[0].equals(along) and not shapely.union_all(v[1:]).intersects(shapely.box(0, -3.6, 100, 3.6))


def test_paving_away_from_streets_stays_whole():
    far = shapely.box(20, 10, 30, 20)
    assert yielding([far], [ROAD]) == [far] and yielding([], [ROAD]) == []
