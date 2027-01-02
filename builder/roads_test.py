import unittest

import numpy as np

import roads


class Level(unittest.TestCase):
    def test_a_street_runs_evenly_under_a_bridge_where_the_lidar_shows_a_hill(self):
        z = np.r_[np.full(20, 64.7), 64.7 + 5 * np.hanning(12), np.full(20, 65.0)]
        under = np.zeros(52, bool)
        under[20:32] = True
        got = roads.level(z, under)
        self.assertLess(got.max(), 65.01)
        self.assertLess(abs(np.diff(got)).max(), 0.05)
        self.assertTrue((got[:18] == z[:18]).all() and (got[34:] == z[34:]).all())

    def test_a_street_that_ends_under_a_bridge_keeps_its_height(self):
        z = np.linspace(70, 66, 30)
        under = np.arange(30) > 20
        self.assertTrue((roads.level(z, under) == z).all())

    def test_a_long_cover_is_not_a_bridge_over_the_street(self):
        z = np.linspace(70, 60, 90) ** 1.01
        under = (np.arange(90) > 10) & (np.arange(90) < 70)
        self.assertTrue((roads.level(z, under) == z).all())


class Footed(unittest.TestCase):
    def setUp(self):
        import shapely

        self.was = roads.area
        walk = shapely.unary_union([shapely.box(0, 0, 60, 2.0), shapely.box(0, 20, 60, 24.0)])
        road = shapely.box(0, 2.0, 60, 20.0)
        roads.area = lambda i, j, k: {1: road, 2: walk}[k]

    def tearDown(self):
        roads.area = self.was

    def test_a_street_tree_stays_where_people_can_pass_or_at_the_kerb(self):
        tree = lambda x, y: [x, y, 70.0, 8.0, 2.0, 0]
        kept, pits = roads.footed([tree(10, 1.0), tree(20, 1.5), tree(30, 21.0), tree(40, 10.0)], 0, 0)
        self.assertEqual([t[0] for t in kept], [10, 20, 30, 40])
        self.assertEqual(len(pits), 3)
        kept, pits = roads.footed([tree(10, 0.75)], 0, 0)
        self.assertEqual(kept, [])
        self.assertEqual(pits, [])

    def test_a_tree_that_only_grows_in_solarpunk_leaves_no_hole_in_todays_sidewalk(self):
        kept, pits = roads.footed([[10, 0.75, 70.0, 8.0, 2.0, 1], [30, 23.8, 70.0, 8.0, 2.0, 1]], 0, 0)
        self.assertEqual([t[0] for t in kept], [10])
        self.assertEqual(pits, [])

    def test_plants_go_from_the_sidewalk_and_solarpunk_plants_only_from_paths_away_from_streets(self):
        import bushes

        walk, path = roads.paving(0, 0)
        at = np.array([[10, 1.0], [10, 1.0], [10, 2.1], [30, 23.9], [10, 1.0]])
        kind = np.array([bushes.SHRUB, bushes.SHRUB, bushes.SHRUB, bushes.BLOOM, bushes.CLIMBER])
        dream = np.array([False, True, False, False, False])
        self.assertEqual(
            bushes.trodden(at, kind, np.ones(5), np.zeros(5), dream, walk, path).tolist(),
            [True, False, False, False, False],
        )

    def test_a_hedge_that_reaches_onto_the_sidewalk_goes(self):
        import bushes

        walk, path = roads.paving(0, 0)
        at = np.array([[30.0, -1.0], [30.0, -1.0]])
        turn = np.array([np.pi / 2, 0.0])
        self.assertEqual(
            bushes.trodden(at, np.full(2, bushes.BOX), np.full(2, 4.0), turn, np.zeros(2, bool), walk, path).tolist(),
            [True, False],
        )


class Slopes(unittest.TestCase):
    at = np.c_[np.arange(0, 100, 2.0), np.zeros(50)]

    def test_a_real_hill_stays_as_it_is(self):
        z = 0.1 * self.at[:, 0]
        np.testing.assert_allclose(roads.eased(z, self.at), z)

    def test_a_step_in_the_laser_becomes_a_slope_a_car_can_climb(self):
        z = np.where(self.at[:, 0] < 50, 66.0, 67.6)
        got = roads.eased(z, self.at)
        self.assertLessEqual(abs(np.diff(got)).max() / 2, 0.1401)
        self.assertAlmostEqual(got[0], 66.0)
        self.assertAlmostEqual(got[-1], 67.6)

    def test_a_deep_underpass_is_no_error_and_stays_deep(self):
        z = np.where(abs(self.at[:, 0] - 50) < 12, 67.5, 72.5)
        np.testing.assert_allclose(roads.eased(z, self.at), z)


class Beds(unittest.TestCase):
    import shapely

    line = shapely.LineString([(4, 32), (60, 32)])
    y, x = np.mgrid[:64, :64] + 0.5

    def test_a_bike_path_on_a_bank_lies_flat_across(self):
        g = (self.y * 0.3).astype(np.float32)
        out = roads.bedded(g, np.zeros_like(g), 0, 0, [(self.line, 2.6)])
        self.assertLess(np.ptp(out[30:34, 20:44], axis=0).max(), 0.05)
        np.testing.assert_allclose(out[:26], g[:26])
        np.testing.assert_allclose(out[38:], g[38:])

    def test_the_road_keeps_its_own_height(self):
        g = (self.y * 0.3).astype(np.float32)
        np.testing.assert_allclose(roads.bedded(g, np.ones_like(g), 0, 0, [(self.line, 2.6)]), g)

    def test_a_wall_beside_the_path_stays_a_wall(self):
        g = np.where(self.y < 30, 0.0, 3.0).astype(np.float32)
        out = roads.bedded(g, np.zeros_like(g), 0, 0, [(self.shapely.LineString([(4, 33), (60, 33)]), 2.6)])
        np.testing.assert_allclose(out[:30], g[:30])

    def test_a_path_meets_the_bridge_at_the_height_it_had(self):
        g = (self.y * 0.3).astype(np.float32)
        out = roads.bedded(g, np.zeros_like(g), 0, 0, [(self.line, 2.6)], [self.shapely.box(60, 20, 80, 44)])
        np.testing.assert_allclose(out[:, 58:], g[:, 58:])
        self.assertGreater(abs(out - g)[:, 20:40].max(), 0.2)

    def test_a_path_along_a_hill_keeps_the_hill(self):
        g = (self.x * 0.08).astype(np.float32)
        np.testing.assert_allclose(
            roads.bedded(g, np.zeros_like(g), 0, 0, [(self.line, 2.6)])[32, 16:48], g[32, 16:48], atol=0.03
        )


class Trails(unittest.TestCase):
    import shapely

    road = shapely.box(0, 0, 100, 8)
    line = [shapely.LineString([(50, 8), (50, 60)])]
    across = shapely.LineString([(30, 40), (70, 40)])

    def test_a_sidewalk_up_to_eight_metres_wide_is_no_path(self):
        self.assertLess(roads.trails(self.shapely.box(0, 8, 100, 15.8), self.road, []).area, 0.1)

    def test_park_paths_that_hang_on_a_sidewalk_stay_without_a_line_in_the_map(self):
        walk = self.shapely.union_all(
            [self.shapely.box(0, 8, 100, 11), self.shapely.box(48, 8, 52, 60), self.shapely.box(20, 56, 80, 60)]
        )
        got = roads.trails(walk, self.road, [])
        self.assertGreater(got.area, 4 * (56 - 11.5) + 60 * 4 - 2)
        self.assertFalse(got.intersects(self.shapely.box(0, 8, 100, 11.3)))

    def test_a_park_path_that_starts_at_the_sidewalk_keeps_its_paved_width(self):
        walk = self.shapely.union(self.shapely.box(0, 8, 100, 10), self.shapely.box(48, 8, 52, 60))
        got = roads.trails(walk, self.road, self.line)
        self.assertAlmostEqual(got.intersection(self.across).length, 4.0, 1)
        self.assertFalse(got.intersects(self.shapely.Point(20, 9)))

    def test_a_paved_path_without_a_line_stays_whole(self):
        self.assertGreater(roads.trails(self.shapely.box(10, 30, 60, 33), self.road, []).area, 145)

    def test_a_line_without_paving_is_a_path_of_its_own_width(self):
        self.assertAlmostEqual(
            roads.trails(self.shapely.Polygon(), self.road, self.line).intersection(self.across).length, 2.7, 1
        )

    def test_the_edge_of_a_slanted_path_is_straight(self):
        l = self.shapely.LineString([(0, 0), (32, 21)])
        d = roads.far(roads.trails(self.shapely.Polygon(), self.shapely.Polygon(), [l]), 0, 0, 32)
        y, x = np.mgrid[:64, :64] / 2 + 0.25
        true = self.shapely.distance(l, self.shapely.points(x, y)) - 1.35
        near = (abs(true) < 0.6) & (x > 4) & (x < 28) & (y > 3)
        self.assertLess(abs(d - true)[near].max(), 0.12)


if __name__ == "__main__":
    unittest.main()
