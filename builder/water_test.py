import unittest

import numpy as np

import water


class Levels(unittest.TestCase):
    walls = [46.63, 46.70, 51.49, 51.76, 54.76, 57.83, 60.75, 64.25]

    def test_climbs(self):
        z = np.array(water.stand(self.walls, 41.55))
        self.assertTrue((np.diff(np.r_[41.55, z]) > 1.5).all())

    def test_never_over_its_own_wall(self):
        z = np.array(water.stand(self.walls, 41.55))
        self.assertTrue((np.array(self.walls) - z >= water.RULES["full"] - 1e-9).all())

    def test_full_where_the_walls_rise(self):
        z = water.stand(self.walls, 41.55)
        self.assertAlmostEqual(self.walls[7] - z[7], water.RULES["full"])
        self.assertAlmostEqual(self.walls[4] - z[4], water.RULES["full"])


class Odd(unittest.TestCase):
    river = np.full((60, 60), 41.55)

    def test_a_river_joined_above_its_falls_is_found(self):
        z = self.river.copy()
        z[:, 40:] = 53.4
        m = water.odd(z, 41.55, 8)
        self.assertTrue(m[:, 42:].all())
        self.assertFalse(m[:, :38].any())

    def test_a_rapid_is_cut_where_it_starts_to_rise(self):
        z = self.river + np.clip(np.arange(60) - 30, 0, 20) * 0.15
        m = water.odd(z, 41.55, 8)
        edge = int(np.argmax(m[30]))
        self.assertLess(abs(z[30, edge] - 41.55), 0.8)

    def test_banks_boats_and_noise_stay_with_the_river(self):
        z = self.river + np.random.default_rng(1).normal(0, 0.2, (60, 60))
        z[10, 10] = 47
        z[20:22, 30:32] = 45
        self.assertFalse(water.odd(z, 41.55, 8).any())

    def test_the_water_under_a_bridge_follows_the_nearest_open_water(self):
        z = self.river.copy()
        z[:, 40:] = 53.4
        z[20:24] = np.nan
        m = water.odd(z, 41.55, 8)
        self.assertTrue(m[22, 45:].all())
        self.assertFalse(m[22, :36].any())


class Beyond(unittest.TestCase):
    first, last = np.array([[0.0, 0, 4, 0, 1, 1, 0, 0, 1, 0]]), np.array([[4.0, 0, 8, 0, 1, 1, 0, 0, 0, 1]])

    def test_beside_a_wall_is_not_past_its_end(self):
        self.assertEqual(water.beyond(self.first, np.array([[2.0, 3.0]]))[0], 0)
        self.assertEqual(water.beyond(self.last, np.array([[8.0, 5.0]]))[0], 0)

    def test_counts_metres_past_the_end(self):
        self.assertAlmostEqual(water.beyond(self.first, np.array([[-3.0, 1.0]]))[0], 3)
        self.assertAlmostEqual(water.beyond(self.last, np.array([[10.0, 1.0]]))[0], 2)

    def test_a_wall_that_goes_on_has_no_end(self):
        self.assertEqual(water.beyond(self.first, np.array([[9.0, 1.0]]))[0], 0)


class Held(unittest.TestCase):
    def test_a_wall_holds_the_land_behind_it_and_a_strip_of_water_before_it(self):
        self.assertTrue(water.held(np.array([0.0, 3, 6, -1, -3]), np.zeros(5)).all())

    def test_the_bed_further_out_belongs_to_the_natural_shore_across(self):
        self.assertFalse(water.held(np.array([-5.0, -12, 7]), np.zeros(3)).any())

    def test_nothing_is_held_past_the_end_of_a_wall(self):
        self.assertFalse(water.held(np.array([1.0]), np.array([3.0]))[0])


class Outward(unittest.TestCase):
    def test_points_away_from_water(self):
        n = water.outward(np.array([[0.0, 0], [4, 0], [8, 0]]))
        self.assertTrue(np.allclose(np.abs(n[:, 1]), 1))
        self.assertTrue(np.allclose(n, n[0]))


if __name__ == "__main__":
    unittest.main()
