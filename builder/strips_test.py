import unittest

import strips


class Shares(unittest.TestCase):
    def test_strips_fill_the_street_and_never_overlap(self):
        for w in (3, 5, 7, 9, 12, 14, 18, 26):
            for rail in (0, 1):
                v = strips.shares(w, rail)
                self.assertAlmostEqual(v[0][1], w / 2)
                self.assertTrue(all(abs(a[2] - b[1]) < 1e-9 for a, b in zip(v, v[1:])))
                self.assertLessEqual(-v[-1][2], w / 2 + 1e-6)
                self.assertTrue(all(a > b for _, a, b in v))

    def test_wide_streets_carry_rails_only_where_a_line_runs(self):
        self.assertIn("rail", [k for k, *_ in strips.shares(18, True)])
        self.assertNotIn("rail", [k for k, *_ in strips.shares(18, False)])


if __name__ == "__main__":
    unittest.main()
