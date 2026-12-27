import unittest

import numpy as np
import shapely

import through

HOUSE = shapely.box(0, 0, 20, 10)


class Heights(unittest.TestCase):
    def test_a_mapped_height_in_metres_or_feet(self):
        self.assertEqual(
            [
                round(through.feet(v), 2) if through.feet(v) else None
                for v in ("4", "3.15", "9'6\"", "7'0\"", "default", None)
            ],
            [4.0, 3.15, 2.9, 2.13, None, None],
        )

    def test_a_street_needs_more_room_than_a_path(self):
        self.assertEqual(
            [through.clear({"highway": h}) for h in ("residential", "service", "footway")]
            + [through.clear({"highway": "footway"}, True)],
            [4.5, 4.5, 3.0, 4.2],
        )

    def test_one_storey_stays_on_top(self):
        self.assertAlmostEqual(through.ceiling({"highway": "residential", "maxheight": "9"}, 60, 70), 66.8)
        self.assertAlmostEqual(through.ceiling({"highway": "residential"}, 60, 90), 64.5)

    def test_a_roof_on_posts_keeps_only_its_roof(self):
        self.assertAlmostEqual(through.ceiling({"highway": "service"}, 60, 64.9), 64.4)

    def test_nobody_has_to_stoop(self):
        self.assertAlmostEqual(through.ceiling({"highway": "service", "maxheight": "1.9"}, 60, 90), 62.4)


class Room(unittest.TestCase):
    def test_the_way_goes_through_both_fronts_and_no_further(self):
        r = through.strip(shapely.LineString([(8, 0.2), (8, 9.8)]), 2, HOUSE)
        self.assertAlmostEqual(r.area, 40, places=6)
        self.assertEqual(r.bounds, (6, 0, 10, 10))

    def test_only_the_sides_get_walls(self):
        w = through.sides(shapely.box(6, 0, 10, 10), HOUSE)
        self.assertEqual(sorted(sorted({round(float(x)) for x in p[:, 0]}) for p, _ in w), [[6], [10]])

    def test_a_way_that_ends_inside_gets_a_wall_at_its_end(self):
        w = through.sides(shapely.box(6, 0, 10, 7), HOUSE)
        self.assertEqual(len(w), 1)
        self.assertEqual(float(w[0][0][:, 1].max()), 7)

    def test_a_sidewalk_beside_the_street_belongs_to_it_and_a_crossing_path_does_not(self):
        l = [
            (shapely.LineString([(12, -5), (12, 15)]), 1.0),
            (shapely.LineString([(0, 5), (20, 5)]), 1.0),
            (shapely.LineString([(19.5, -5), (19.5, 15)]), 1.0),
        ]
        t = shapely.STRtree([q for q, _ in l])
        self.assertEqual(
            [round(c.coords[0][0]) for c, _ in through.beside(shapely.LineString([(8, 0), (8, 10)]), HOUSE, l, t)], [12]
        )


class Unmapped(unittest.TestCase):
    way = {"highway": "residential"}

    def test_a_street_through_a_house_opens_it_a_path_along_or_over_a_corner_does_not(self):
        self.assertEqual(
            [
                through.across(shapely.LineString(l), HOUSE, self.way)
                for l in ([(8, -5), (8, 15)], [(-5, 0.8), (25, 0.8)], [(14, -3), (23, 6)], [(8, -5), (8, 5)])
            ],
            [True, False, False, False],
        )

    def test_halls_stairs_bridges_and_upper_floors_are_not_streets(self):
        self.assertEqual(
            [
                through.plain({**self.way, **t})
                for t in (
                    {},
                    {"level": "1"},
                    {"indoor": "yes"},
                    {"bridge": "yes"},
                    {"layer": "-1"},
                    {"highway": "steps"},
                )
            ],
            [True] + [False] * 5,
        )

    def test_a_footbridge_between_two_houses_may_be_thin_where_the_map_calls_it_a_roof(self):
        l = shapely.LineString([(3, -5), (3, 8)])
        p = shapely.box(0, 0, 6.9, 2.9)
        near = shapely.box(-9, -9, 0, 12).union(shapely.box(6.9, -9, 16, 12))
        self.assertEqual(
            [through.across(l, p, {"highway": "footway"}), through.across(l, p, {"highway": "footway"}, True)],
            [False, True],
        )
        self.assertTrue(through.bridging(p, [l.intersection(p)], 8.0, near))

    def test_a_thin_low_house_across_the_street_is_a_bridge_a_tower_or_a_square_house_is_not(self):
        l = [shapely.LineString([(8, 0), (8, 10)])]
        thin = shapely.box(0, 0, 30, 10)
        ends = shapely.box(-9, -9, -0.1, 19).union(shapely.box(30, 0, 40, 10))
        row = shapely.box(0, 10, 30, 20).union(shapely.box(0, -10, 30, 0))
        self.assertEqual(
            [
                through.bridging(*a)
                for a in (
                    (thin, l, 9, ends),
                    (thin, l, 35, ends),
                    (thin, l, 9, shapely.box(50, 0, 60, 9)),
                    (thin, l, 9, row),
                    (shapely.box(0, 0, 14, 10), l, 9, ends),
                    (thin, [shapely.LineString([(0, 5), (30, 5)])], 9, ends),
                )
            ],
            [True] + [False] * 5,
        )


class Together(unittest.TestCase):
    def test_ways_that_share_a_house_and_houses_that_share_a_way(self):
        self.assertEqual(
            sorted((sorted(w), sorted(h)) for w, h in through.groups({1: [10], 2: [10, 11], 3: [12]})),
            [([1, 2], [10, 11]), ([3], [12])],
        )


class Struck(unittest.TestCase):
    def setUp(self):
        self.old = through.crossed, through.world
        through.crossed = lambda: (
            {1: ({"highway": "service"}, shapely.LineString([(8, -5), (8, 15)]))},
            {1: [0]},
            {},
            [],
        )
        through.world = lambda: ([(77, HOUSE, {})], None)

    def tearDown(self):
        through.crossed, through.world = self.old

    def test_a_way_runs_into_a_wall_until_the_house_is_open_high_enough(self):
        room = {"house": 77, "z": 64.5, "room": [[6, 0, 10, 0, 10, 10, 6, 10, 6, 0]]}
        land = lambda p: np.full(len(p), 60.0)
        self.assertEqual(
            [len(through.struck(land, l)) for l in ([], [room], [{**room, "z": 62.0}], [{**room, "house": 5}])],
            [1, 0, 1, 1],
        )


if __name__ == "__main__":
    unittest.main()
