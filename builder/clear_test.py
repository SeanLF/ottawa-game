import unittest

import numpy as np
import shapely

import clear

PATH = clear.join([(shapely.LineString([(0, 0), (100, 0)]), 3.0)])


class Clear(unittest.TestCase):
    def test_every_plant_kept_is_clear_of_the_path_with_its_leaves(self):
        rng = np.random.default_rng(1)
        at = rng.uniform([5, -6], [95, 6], (4000, 2))
        reach = rng.uniform(0.1, 1.2, 4000)
        now, keep = clear.aside(PATH, at, reach)
        self.assertTrue((clear.gap(PATH, now[keep]) >= reach[keep] + clear.GAP).all())
        self.assertGreater(keep.mean(), 0.5)

    def test_a_plant_already_clear_does_not_move(self):
        now, keep = clear.aside(PATH, [[50, 4]], [0.5])
        self.assertTrue(keep[0])
        self.assertEqual(now.tolist(), [[50, 4]])

    def test_a_plant_on_the_edge_steps_off_on_its_own_side(self):
        now, keep = clear.aside(PATH, [[50, 1.4], [50, -1.6]], [0.3, 0.3])
        self.assertTrue(keep.all())
        self.assertGreater(now[0, 1], 2.4)
        self.assertLess(now[1, 1], -2.4)

    def test_a_plant_between_two_close_paths_goes(self):
        both = clear.join(
            [(shapely.LineString([(0, 0), (100, 0)]), 3.0), (shapely.LineString([(0, 4), (100, 4)]), 3.0)]
        )
        self.assertFalse(clear.aside(both, [[50, 2]], [0.3])[1][0])

    def test_the_drawn_paving_counts_with_its_kerb(self):
        x = (np.arange(80) + 0.5) / 2
        way = np.clip(128 + 16 * (3 - np.abs(x - 20)), 0, 255)[None].repeat(80, 0)
        shape = clear.drawn(way, 100, 200)
        self.assertAlmostEqual(shape.bounds[0], 100 + 17 - clear.KERB, delta=0.15)
        self.assertAlmostEqual(shape.bounds[2], 100 + 23 + clear.KERB, delta=0.15)

    def test_a_lawn_inside_a_ring_of_paving_stays_open(self):
        y, x = np.mgrid[:80, :80] / 2
        r = np.hypot(x - 20, y - 20)
        shape = clear.drawn(np.clip(128 + 16 * (2 - np.abs(r - 12)), 0, 255), 0, 0)
        self.assertGreater(clear.gap(shape, [[20, 20]])[0], 8)

    def test_the_slope_is_that_of_the_drawn_triangles(self):
        y, x = np.mgrid[:40, :40]
        self.assertTrue(np.allclose(clear.slope(0.6 * x + 0.3 * y, 6), np.hypot(0.6, 0.3), atol=1e-4))

    def test_low_plants_are_judged_where_the_page_will_put_them(self):
        rng = np.random.default_rng(5)
        rows = np.c_[
            rng.uniform(5, 95, 3000), rng.uniform(0, 9, 3000), np.zeros(3000), rng.uniform(0.5, 1.6, 3000)
        ].tolist()
        kept = np.array(clear.scatter(rows, PATH, 0, 0))
        g = clear.gap(PATH, clear.settled(clear.packed(kept, 0, 0), 0, 0))
        alone = kept[:, 3] < 0
        self.assertTrue((g >= clear.GAP + 0.7 * clear.tall(abs(kept[:, 3])) - 1e-9).all())
        self.assertTrue((g[~alone] >= clear.GAP + clear.SPREAD).all())
        self.assertTrue(alone.any() and (~alone).any())

    def test_a_tree_of_the_new_city_may_step_into_a_street_that_is_gone_and_a_real_one_may_not(self):
        free, street, ground = np.zeros((128, 128), bool), np.ones((128, 128), bool), np.full((128, 128), 7.0)
        rows = [[50, 1.4, 0, 8, 3, 0], [60, 1.4, 0, 8, 3, 1]]
        now = clear.trees(rows, PATH, 0, 0, free, street, 0, 0, ground)
        self.assertEqual([t[5] for t in now], [1])
        self.assertEqual(now[0][2], 7.0)
        self.assertGreater(now[0][1], 2.3)

    def test_no_paths_changes_nothing(self):
        now, keep = clear.aside(shapely.Polygon(), [[1, 1]], [1.0])
        self.assertTrue(keep[0])
        self.assertEqual(now.tolist(), [[1, 1]])

    def test_nothing_grows_on_a_deck_or_leans_over_it(self):
        import bushes

        deck = shapely.STRtree([shapely.box(0, 0, 20, 4)])
        at = np.array([[10, 2.0], [10, 4.6], [10, 5.4], [23.0, 2], [23.0, 2], [10, 2.0]])
        kind = np.array([bushes.SHRUB, bushes.SHRUB, bushes.SHRUB, bushes.BOX, bushes.BOX, bushes.PLANTER])
        wide = np.array([1.6, 1.6, 1.6, 8.0, 8.0, 1.5])
        turn = np.array([0, 0, 0, 0, np.pi / 2, 0])
        self.assertEqual(
            bushes.decked(at, kind, wide, np.full(6, 0.7), turn, deck).tolist(), [True, True, False, True, False, True]
        )

    def test_a_tree_without_a_kind_takes_the_kind_of_its_known_neighbours(self):
        listed = np.array([[0, 0], [100, 0], [5, 0]], float)
        kind = np.array([4, 7, 0])
        at = [[10, 0], [95, 0], [50, 45], [1, 0], [99, 0]]
        self.assertEqual(
            clear.kin(at, [0, 0, 0, 3, 0], [True, True, True, True, False], listed, kind).tolist(), [4, 7, 0, 3, 0]
        )

    def test_a_listed_tree_without_a_girth_is_young_unless_the_scan_saw_it_taller(self):
        young = [clear.grown(x, 2.0, clear.UNKNOWN, 0.0) for x in range(40)]
        self.assertGreaterEqual(min(young), 4.4)
        self.assertLessEqual(max(young), 5.8)
        self.assertGreater(len({round(h, 1) for h in young}), 5)
        self.assertEqual(clear.grown(0, 0, clear.UNKNOWN, 9.0), 9.0)
        self.assertGreater(clear.grown(0, 0, 1.5, 0.0), 13)


if __name__ == "__main__":
    unittest.main()
