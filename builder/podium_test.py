import random
import unittest

import shapely

import podium


def part(x0, y0, x1, y1, high, **more):
    return {
        "ring": [[x0, y0], [x1, y0], [x1, y1], [x0, y1]],
        "holes": [],
        "height": high,
        "measured": [high, high, high],
        **more,
    }


FOOT = shapely.box(0, 0, 40, 30)


class Stack(unittest.TestCase):
    def test_a_tower_stands_on_its_podium(self):
        t = podium.stack([part(0, 0, 40, 30, 12), part(10, 5, 25, 20, 60)], FOOT)
        self.assertEqual([(q.area, a, b) for q, a, b in t], [(1200, 0, 12), (225, 12, 60)])

    def test_no_wall_between_two_parts_of_one_height(self):
        t = podium.stack([part(0, 0, 40, 30, 10), part(0, 0, 20, 10, 30), part(20, 0, 40, 10, 31)], FOOT)
        self.assertEqual(len(t), 2)
        self.assertEqual(t[1][0].area, 400)
        self.assertEqual(len(t[1][0].exterior.coords), 5)

    def test_every_tier_rests_on_the_one_below(self):
        rnd = random.Random(4)
        for _ in range(60):
            parts = [part(0, 0, 40, 30, 8)] + [
                part(
                    x := rnd.randint(0, 30),
                    y := rnd.randint(0, 20),
                    x + rnd.randint(4, 10),
                    y + rnd.randint(4, 10),
                    rnd.randint(9, 90),
                )
                for _ in range(6)
            ]
            t = podium.stack(parts, FOOT)
            for q, lo, hi in t:
                self.assertLess(lo, hi)
                below = shapely.unary_union([w for w, _, b in t if b == lo]) if lo else FOOT
                self.assertLess(q.difference(below.buffer(0.3)).area, 0.5)

    def test_ground_no_part_covers_takes_the_lowest_level_of_the_scan(self):
        self.assertEqual(
            [(round(q.area), a, b) for q, a, b in podium.stack([part(0, 0, 30, 30, 70)], FOOT, 9.0)],
            [(1200, 0, 9), (900, 9, 70)],
        )

    def test_a_small_step_makes_no_seam(self):
        self.assertEqual(
            [(round(a), round(b)) for _, a, b in podium.stack([part(0, 0, 40, 29, 20), part(0, 29, 40, 30, 9)], FOOT)],
            [(0, 20)],
        )

    def test_parts_that_leave_most_of_the_house_open_are_not_used(self):
        self.assertIsNone(podium.stack([part(0, 0, 10, 10, 20)], FOOT))
        self.assertIsNone(podium.stack([], FOOT))


class Top(unittest.TestCase):
    def test_the_map_counts_where_the_scan_agrees(self):
        self.assertEqual(podium.top({"height": 30, "measured": [0, 28, 0]}), 30)

    def test_a_wrong_height_gives_way_to_the_scan(self):
        self.assertEqual(podium.top({"height": 10, "measured": [0, 27, 0]}), 27)

    def test_a_house_newer_than_the_scan_gets_its_storeys(self):
        self.assertAlmostEqual(podium.top({"floors": 20, "measured": [0, 0.4, 0]}), 66)


if __name__ == "__main__":
    unittest.main()
