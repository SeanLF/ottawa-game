import numpy as np
import shapely

import fences
from land import CELL

LINE = ["fence_board", 1.0, 7, 100.0, 20.0, 300.0, 20.0, 300.0, 140.0]


def test_a_line_over_three_blocks_is_cut_at_the_borders_and_loses_nothing():
    out = fences.packed([LINE], ["fence_board"])
    assert set(out) == {"0,0", "1,0", "2,0", "2,1"}
    far = 0.0
    for name, rows in out.items():
        i, j = map(int, name.split(","))
        for r in rows:
            c = np.cumsum(np.reshape(r[3:], (-1, 2)), axis=0) / 100
            assert c.min() >= 0 and c.max() <= CELL
            far += shapely.LineString(c).length
    assert abs(far - 320) < 0.05


def test_a_crumb_at_a_border_is_left_out():
    assert set(fences.packed([["fence_low", 1.0, 7, 100.0, 20.0, 128.3, 20.0]], ["fence_low"])) == {"0,0"}


def test_a_run_stops_where_the_ground_is_not_free_and_goes_on_behind_it():
    look = lambda p, solids: (p[:, 0] > 10) & (p[:, 0] < 14)
    got = list(fences.runs(shapely.LineString([(0, 0), (30, 0)]), look, None))
    assert len(got) == 2 and got[0][-1][0] <= 10 and got[1][0][0] >= 14 and got[1][-1][0] == 30


def test_a_scrap_between_two_gaps_does_not_stand():
    assert not list(fences.runs(shapely.LineString([(0, 0), (5, 0)]), lambda p, s: (p[:, 0] < 2) | (p[:, 0] > 3), None))
