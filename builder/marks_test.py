import unittest

import numpy as np
import shapely

import marks


def street(x, way, n=40):
    s = np.arange(n) * 2.0
    return {
        "at": np.c_[np.full(n, float(x)), s],
        "normal": np.c_[np.full(n, -1.0), np.zeros(n)],
        "s": s,
        "place": np.zeros(n, int),
        "run": [(0, 0)],
        "kerb": [np.full(n, 1.95), np.full(n, 1.95)],
        "sections": [
            {
                "from": 0.0,
                "to": s[-1],
                "lanes": [{"kind": "drive", "way": way, "wide": 3.7}],
                "off": np.stack([np.full(n, 1.85), np.full(n, -1.85)]),
            }
        ],
    }


def pair(gap, ways=(-1, 1)):
    return {
        "spines": [street(0, ways[0]), street(3.7 + gap, ways[1])],
        "edges": {0: {"class": "primary"}},
        "ends": [[], []],
    }


class Middle(unittest.TestCase):
    def test_a_yellow_line_runs_where_two_opposite_carriageways_touch(self):
        got = marks.middles(pair(0.3), {})
        self.assertEqual([m[0] for m in got], [marks.YELLOW])
        np.testing.assert_allclose(got[0][2][:, 0], 2.0, atol=1e-6)

    def test_no_line_where_a_median_lies_between_or_both_run_the_same_way(self):
        self.assertEqual(marks.middles(pair(3.0), {}), [])
        self.assertEqual(marks.middles(pair(0.3, (1, 1)), {}), [])

    def test_a_narrow_strip_is_road_unless_the_city_surveyed_a_median_there(self):
        self.assertEqual(sorted(round(float(m[2][:, 0].mean()), 2) for m in marks.middles(pair(1.7), {})), [1.95, 3.45])
        self.assertEqual(marks.middles(pair(1.7), {}, known=shapely.STRtree([shapely.box(2.4, -5, 3.0, 200)])), [])

    def test_the_seam_between_them_becomes_road(self):
        both = shapely.union(shapely.box(-1.85, 0, 1.85, 78), shapely.box(2.15, 0, 5.85, 78))
        cells = {(0, 0): tuple(shapely.to_wkb(q) for q in (both, both, shapely.box(1.85, 0, 2.15, 78)))}
        out, _ = marks.filled(pair(0.3), cells)
        road, _, walk = (shapely.from_wkb(q) for q in out[0, 0])
        self.assertTrue(road.buffer(0.01).contains(shapely.box(-1.8, 1, 5.8, 77)))
        self.assertLess(walk.area, 0.5)


if __name__ == "__main__":
    unittest.main()
