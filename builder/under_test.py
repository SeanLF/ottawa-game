import unittest

import numpy as np
import shapely

import under

turn = lambda a, b: a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]


class Floors(unittest.TestCase):
    s = np.arange(0, 31.0)

    def test_a_lamp_post_in_the_laser_makes_no_bump_in_the_way_down(self):
        z = 70 - 0.05 * self.s
        w = z.copy()
        w[12] += 3
        self.assertLess(abs(under.settled(self.s, w) - z).max(), 0.13)

    def test_the_edge_of_the_roof_does_not_lift_the_floor_at_the_mouth(self):
        z = 66 + 0.05 * self.s
        w = z.copy()
        w[:4] += [3, 2, 1, 0.4]
        self.assertLess(abs(under.mouthed(self.s, w) - z).max(), 0.05)

    def test_the_passage_starts_where_there_is_room_for_a_roof(self):
        self.assertEqual(under.portal(self.s, np.r_[1, 2, 2.5, 3.2, np.full(27, 4.0)]), 3.0)

    def test_with_ground_enough_everywhere_it_starts_at_the_mouth(self):
        self.assertEqual(under.portal(self.s, np.full(31, 4.0)), 0.0)

    def test_a_house_above_the_mouth_is_no_ground_to_dig_into(self):
        top = lambda p, laser=True: np.where(p[:, 0] > 5, 80.0, 60.0) if laser else np.full(len(p), 60.0)
        got = under.covered(top, np.array([[0.0, 0], [9.0, 0]]))
        self.assertEqual(got.tolist(), [60.0, 60.0 + under.ROOF])


class Shapes(unittest.TestCase):
    O = shapely.box(3, 3, 9, 7.5)

    def area(self, v):
        v = np.reshape(v, (-1, 3, 2))
        return abs(turn(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])).sum() / 2

    def test_ground_and_opening_together_are_the_whole_ground(self):
        e = under.remains([self.O])[(0, 0)]
        self.assertAlmostEqual(len(e["gone"]) * 2 - self.area(e["left"]), self.O.area, places=2)

    def test_an_opening_over_a_block_border_is_cut_in_both_blocks(self):
        self.assertEqual(sorted(under.remains([shapely.box(126, 3, 131, 7)])), [(0, 0), (1, 0)])

    def test_two_openings_that_share_a_triangle_leave_no_scrap_in_each_other(self):
        e = under.remains([shapely.box(0, 0, 1, 2), shapely.box(1, 0, 2, 2)])
        self.assertEqual((e[(0, 0)]["gone"], e[(0, 0)]["left"]), ([0, 1], []))

    def test_triangles_look_up(self):
        v, t = under.spread(self.O)
        a, b, c = (v[t[:, k]] for k in range(3))
        self.assertTrue((turn(b - a, c - a) > 0).all())


class Sides(unittest.TestCase):
    def kinds(self, d, inside=False):
        p = np.zeros((4, 2))
        return under.sides(p, p, np.full(4, 60.0), np.full(4, 62.7), 60 + np.full(4, float(d)), np.full(4, inside))[
            0
        ].tolist()

    def test_ground_above_gets_a_wall_ground_below_a_curb_level_ground_nothing(self):
        self.assertEqual(
            [self.kinds(2)[0], self.kinds(-1)[0], self.kinds(0.05)[0], self.kinds(2, True)[0]], [1, -1, 0, 2]
        )

    def test_runs_close_the_ring(self):
        self.assertEqual(sum(n for _, n, _ in under.runs(np.array([1, 1, 0, 0, 1]))), 5)
        self.assertEqual(under.runs(np.ones(4, int)), [(0, 4, 1)])


if __name__ == "__main__":
    unittest.main()
