import math
import unittest

import shapely

from beaches import guessed, inland, nets_in, waterline

SAND = shapely.box(0, 0, 100, 40)
WATER = shapely.box(-200, 40, 300, 200)


class Beaches(unittest.TestCase):
    def test_the_water_lies_on_the_left_of_the_waterline(self):
        for water in (WATER, shapely.box(-200, -90, 300, 0)):
            (line,) = waterline(SAND, water)
            (ax, ay), (bx, by) = line.coords[0], line.coords[-1]
            mid = line.interpolate(0.5, normalized=True)
            n = math.hypot(bx - ax, by - ay)
            self.assertTrue(water.contains(shapely.Point(mid.x - (by - ay) / n * 2, mid.y + (bx - ax) / n * 2)))
            self.assertGreater(line.length, 100)
            self.assertLess(line.length, 132)

    def test_a_chair_stands_on_the_sand_and_looks_at_the_water(self):
        (line,) = waterline(SAND, WATER)
        x, y, turn = inland(line, line.length / 2, 4.5)
        self.assertAlmostEqual(y, 35.5)
        self.assertAlmostEqual(math.sin(turn), 1)

    def test_a_net_stands_across_the_long_side(self):
        ((x, y, turn),) = nets_in(shapely.box(0, 0, 18, 9))
        self.assertEqual((x, y), (9, 4.5))
        self.assertAlmostEqual(math.sin(turn), 1)
        self.assertEqual(len(nets_in(shapely.box(0, 0, 50, 30))), 4)

    def test_guessed_courts_fit_on_the_sand_apart_from_each_other(self):
        found = guessed(SAND, waterline(SAND, WATER), 2)
        self.assertEqual(len(found), 2)
        self.assertTrue(all(shapely.buffer(SAND, -6).contains(shapely.Point(x, y)) for x, y, _ in found))
        self.assertGreater(math.dist(found[0][:2], found[1][:2]), 12)


if __name__ == "__main__":
    unittest.main()
