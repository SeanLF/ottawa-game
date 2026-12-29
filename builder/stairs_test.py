import unittest

import numpy as np

import stairs


class Ends(unittest.TestCase):
    def test_the_step_count_says_whether_a_stair_ends_on_the_bridge(self):
        self.assertEqual(stairs.ends([66.3], [67.1, 73.3], 44, 1), (66.3, 73.3))
        self.assertEqual(stairs.ends([66.3], [67.1, 73.3], 5, 1), (66.3, 67.1))

    def test_without_a_count_a_stair_that_goes_up_takes_the_bridge(self):
        self.assertEqual(stairs.ends([66.3], [66.4, 73.3], None, 1), (66.3, 73.3))


class Profile(unittest.TestCase):
    S = np.arange(0, 10.5, 0.5)

    def test_a_stair_follows_the_ground_with_its_landing(self):
        g = np.interp(self.S, [0, 3, 7, 10], [10, 11.5, 11.5, 13])
        z = stairs.profile(self.S, g, 10, 13, False)
        self.assertTrue((z >= g - 1e-9).all())
        self.assertTrue((np.diff(z) >= -1e-9).all())
        self.assertAlmostEqual(z[10], 11.5)

    def test_a_cliff_becomes_a_climb_people_can_walk(self):
        g = np.where(self.S < 8, 10.0, 13.0)
        z = stairs.profile(self.S, g, 10, 13, False)
        self.assertLessEqual(np.diff(z).max() / 0.5, stairs.STEEP + 1e-9)
        self.assertTrue((z >= g - 1e-9).all())

    def test_a_stair_going_down_is_the_same_one_turned_round(self):
        g = np.interp(self.S, [0, 10], [13, 10])
        self.assertTrue(np.allclose(stairs.profile(self.S, g, 13, 10, False), g))

    def test_a_stair_up_to_a_bridge_climbs_evenly_over_low_ground(self):
        self.assertTrue(np.allclose(stairs.profile(self.S, np.full(21, 10.0), 10, 17, True), 10 + 0.7 * self.S))


class Treads(unittest.TestCase):
    def test_the_count_on_the_map_wins_when_its_steps_can_be_climbed(self):
        self.assertEqual((stairs.treads(3.2, 18), stairs.treads(3.2, 5), stairs.treads(3.2, None)), (18, 20, 20))


class Plain(unittest.TestCase):
    def test_a_straight_even_stair_keeps_two_points_and_a_landing_adds_two(self):
        s = np.arange(0, 10.5, 0.5)
        p = np.c_[s, 0 * s]
        z = 10 + 0.3 * s
        self.assertEqual(len(stairs.plain(s, p, z, z)), 2)
        z = np.interp(s, [0, 3, 7, 10], [10, 11, 11, 12])
        got = stairs.plain(s, p, z, z - 1)
        self.assertEqual(got[:, 0].tolist(), [0, 3, 7, 10])
        self.assertEqual(got[1, 3], 9)

    def test_a_bend_is_kept(self):
        p = np.array([[0.0, 0], [1, 0], [2, 0], [2, 1], [2, 2]])
        s = np.arange(5.0)
        self.assertEqual(stairs.plain(s, p, s, s)[:, :2].tolist(), [[0, 0], [2, 0], [2, 2]])


if __name__ == "__main__":
    unittest.main()


def test_a_stair_that_meets_a_deck_climbs_evenly_to_its_edge():
    flat = {
        "id": 1,
        "wide": 3.0,
        "sort": 0,
        "n": 4,
        "at": [0, 0, 2, 2, 5, 0, 2.1, 2, 11, 0, 2.2, 2],
        "bank": [2] * 6,
        "cut": True,
    }
    up = stairs.climb(flat, [10, 0, 7, 2.2])
    assert up["at"] == [0, 0, 2, 2, 5, 0, 4.5, 2, 10, 0, 7, 2.2]
    assert up["n"] == 31 and up["bank"][-2:] == [2.2, 2.2] and not up["cut"]
