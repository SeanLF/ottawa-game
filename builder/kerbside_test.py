import math
import unittest

import numpy as np

from kerbside import CODE, NAMES, TREES, Face, beside, grown, row, signed, species, stretch


class Yards(unittest.TestCase):
    def test_a_species_name_becomes_one_of_the_models_we_have(self):
        self.assertEqual(
            [
                species(n)[0]
                for n in (
                    "Maple Norway",
                    "Honeysuckle",
                    "Pine White",
                    "Linden Littleleaf",
                    "Locust Honey",
                    "Birch Paper",
                    "Willow Weeping",
                    "Something New",
                )
            ],
            ["maple", "bloom", "spruce", "linden", "locust", "birch", "willow", "maple"],
        )
        self.assertTrue(species("Maple Amur")[1])
        self.assertFalse(species("Maple Red")[1])

    def test_a_thicker_trunk_is_a_taller_and_wider_tree_within_reason(self):
        for kind in TREES:
            sizes = [grown(cm, kind) for cm in (5, 20, 60, 110, 400)]
            self.assertEqual(sizes, sorted(sizes))
            self.assertEqual(sizes[-1], sizes[-2])
            self.assertTrue(all(2 < h < 24 and 1 < w < 14 for h, w in sizes), (kind, sizes))

    def test_a_long_fence_is_cut_into_parts_that_cover_it_end_to_end(self):
        parts = stretch("fence", 10, 20, 10, 57, 1.7)
        self.assertEqual(len(parts), 3)
        self.assertAlmostEqual(sum(p[4] for p in parts) / 16, 37, delta=0.2)
        self.assertEqual({p[2] for p in parts}, {CODE["fence"]})
        self.assertEqual({p[3] for p in parts}, {64})
        self.assertEqual(stretch("hedge", 0, 0, 0.1, 0.1, 1), [])

    def test_every_number_fits_into_one_byte(self):
        self.assertLess(len(NAMES), 256)
        r = row(0, 0, "bench", -math.pi / 2, 999, -3)
        self.assertEqual(r[3:], (192, 255, 0))

    def test_a_crown_over_a_listed_tree_is_not_planted_twice(self):
        crowns = np.zeros((256, 256))
        crowns[3, 10] = 120
        crowns[3, 12] = 90
        left = beside(crowns, np.array([10 * 8 + 5.0]), np.array([3 * 8 + 3.0]))
        self.assertEqual((left[3, 10], left[3, 12]), (0, 90))
        self.assertEqual(beside(crowns, np.zeros(0), np.zeros(0)).sum(), 210)

    def test_a_stop_sign_stands_on_the_right_and_looks_at_the_driver(self):
        road = Face([np.array([[0, 0], [0, 60.0]]), np.array([[-50, 60.0], [50, 60]])])
        ((x, y, name, turn, *_),) = signed(road, 0, 55)
        self.assertEqual(NAMES[name], "stop_sign")
        self.assertGreater(x, 4)
        self.assertAlmostEqual(y, 55)
        self.assertEqual(turn, 192)
        self.assertEqual(signed(road, 0, 5), [])
        self.assertEqual(signed(road, 20, 20), [])


if __name__ == "__main__":
    unittest.main()
