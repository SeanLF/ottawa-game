import unittest

import numpy as np
import shapely

import ends

L = shapely.LineString
ROAD = shapely.box(-100, 0, 200, 14)
road = lambda p: ROAD


class Loose(unittest.TestCase):
    def found(self, *lines, stops=()):
        return [(k, bool(e), round(c)) for k, e, c in ends.loose(list(lines), road, list(stops))]

    def test_the_link_from_the_lane_to_the_middle_of_the_road_goes(self):
        self.assertEqual(self.found(L([(-60, 1.5), (60, 1.5), (66, 7)])), [(0, True, 8)])

    def test_a_lane_that_ends_beside_the_kerb_stays(self):
        self.assertEqual(self.found(L([(-60, 1.5), (60, 1.5)])), [])

    def test_a_path_across_the_road_in_two_halves_stays(self):
        self.assertEqual(self.found(L([(0, -20), (0, 7)]), L([(0, 7), (0, 30)])), [])

    def test_a_lane_that_crosses_a_path_and_runs_on_into_the_road_ends_at_the_path(self):
        self.assertEqual(self.found(L([(-90, 1.5), (150, 1.5)]), L([(90, -6), (40, 6)]))[0][:2], (1, True))

    def test_a_lane_in_the_middle_that_ends_at_a_stop_line_stays(self):
        self.assertEqual(self.found(L([(-60, 3), (20, 3), (60, 5)]), stops=[L([(62, 0), (62, 7)])]), [])

    def test_a_path_on_the_grass_is_cut_only_inside_the_road(self):
        self.assertEqual(self.found(L([(-50, -3), (50, -3), (56, 7)])), [(0, True, 8)])

    def test_the_cut_stops_where_another_lane_begins(self):
        self.assertEqual(
            self.found(L([(-60, 1.5), (60, 1.5), (66, 4), (68, 9)]), L([(66, 4), (120, 4)]))[0], (0, True, 5)
        )

    def test_the_rest_keeps_its_place(self):
        self.assertEqual(
            np.round(ends.cut(L([(0, 0), (100, 0)]), [(True, 10.0), (False, 5.0)]).coords).tolist(), [[5, 0], [90, 0]]
        )


class Width(unittest.TestCase):
    tree = lambda s, *p: (list(p), shapely.STRtree(list(p)))

    def test_the_survey_wins_over_the_map(self):
        p, t = self.tree(shapely.box(0, -1.6, 80, 1.6))
        self.assertAlmostEqual(ends.wide(L([(0, 0), (80, 0)]), 1.5, p, t, 2.6), 3.2, 1)

    def test_a_path_off_the_middle_of_its_paving_stays_inside_it(self):
        p, t = self.tree(shapely.box(0, -1.1, 80, 3))
        self.assertAlmostEqual(ends.wide(L([(0, 0), (80, 0)]), None, p, t, 2.6), 2.2, 1)

    def test_the_map_counts_without_a_survey_but_not_its_1_5(self):
        p, t = self.tree(shapely.box(900, 0, 901, 1))
        self.assertEqual(
            [ends.wide(L([(0, 0), (80, 0)]), w, p, t, 2.6) for w in (3.0, 1.5, None, 9.0)], [3.0, 2.6, 2.6, 4.0]
        )


if __name__ == "__main__":
    unittest.main()
