import unittest

import numpy as np

import soil

N = 96
V, U = np.mgrid[:N, :N].astype(np.float32)
SLOPE = 60 + U * 0.03 - V * 0.05
RNG = np.random.default_rng(3)


def house(r=slice(30, 60), c=slice(30, 60)):
    m = np.zeros((N, N), bool)
    m[r, c] = True
    return m


class Fill(unittest.TestCase):
    def test_a_slope_runs_on_under_a_house(self):
        gone = house()
        self.assertLess(abs(soil.fill(np.where(gone, 0, SLOPE), ~gone) - SLOPE).max(), 0.12)

    def test_known_ground_is_never_moved(self):
        gone = house()
        np.testing.assert_array_equal(soil.fill(SLOPE, ~gone)[~gone], SLOPE[~gone])


class Level(unittest.TestCase):
    def test_a_house_on_a_step_does_not_lift_the_low_side(self):
        built = house(slice(20, 76), slice(30, 60))
        G = np.where(U < 45, 46.0, 55.0).astype(np.float32)
        ok = soil.away(built) > soil.WALL
        got = soil.level(G, ok, built)[25:70]
        self.assertGreater(soil.fill(G, ok)[25:70, 29].max(), 46.5)
        self.assertLess(got[:, 28:30].max(), 46.4)
        self.assertGreater(got[:, 60:62].min(), 54.6)

    def test_a_plain_slope_beside_a_house_stays(self):
        built = house()
        ok = soil.away(built) > soil.WALL
        self.assertLess(abs(soil.level(SLOPE, ok, built) - SLOPE)[~built].max(), 0.12)


class Trusted(unittest.TestCase):
    def ground(self, cover, built):
        G = SLOPE.copy()
        G[cover] -= 2.5
        S = SLOPE.copy()
        S[cover] = 71
        return G, soil.fill(G, soil.trusted(G, S, built))

    def test_a_pit_under_a_roof_the_map_does_not_know_is_filled(self):
        cover = house(slice(30, 60), slice(30, 70))
        mapped = house(slice(30, 60), slice(30, 58))
        G, g = self.ground(cover, mapped)
        self.assertGreater(abs(G - SLOPE).max(), 2.4)
        self.assertLess(abs(g - SLOPE).max(), 0.2)

    def test_a_pit_under_a_narrow_porch_beside_a_house_is_filled(self):
        cover = house(slice(38, 52), slice(58, 62))
        mapped = house(slice(30, 60), slice(30, 58))
        G = SLOPE.copy()
        G[cover] -= 2.5
        S = SLOPE.copy()
        S[cover] = 70 + RNG.normal(0, 0.5, cover.sum())
        S[mapped] = 76
        self.assertFalse(
            (soil.roofs(G, S) & cover & ~soil.cv2.dilate(mapped.astype(np.uint8), np.ones((9, 9))).astype(bool)).any()
        )
        g = soil.fill(G, soil.trusted(G, S, mapped))
        self.assertLess(abs(g - SLOPE).max(), 0.25)

    def test_the_rim_of_a_covered_pit_goes_with_it(self):
        v, u = np.indices((N, N))
        out = np.maximum(0, np.maximum(abs(v - 45), abs(u - 45)) - 10)
        G = SLOPE - np.clip(3 - out * 0.5, 0, 3).astype(np.float32)
        cover = out == 0
        S = G.copy()
        S[cover] = 80
        g = soil.fill(G, soil.trusted(G, S, house(slice(38, 53), slice(38, 53))))
        self.assertGreater((SLOPE - G)[out == 3].max(), 1.4)
        self.assertLess((SLOPE - g).max(), 0.35)

    def test_covered_ground_beside_a_wall_must_fit_the_open_ground(self):
        built = house()
        strip = house(slice(30, 60), slice(60, 66))
        edge = house(slice(30, 60), slice(62, 64))
        for dip in (-0.6, 0.6):
            G = SLOPE.copy()
            G[edge] += dip
            S = SLOPE.copy()
            S[strip] = 76 + RNG.normal(0, 1.0, strip.sum())
            self.assertFalse((soil.trusted(G, S, built) & house(slice(34, 56), slice(62, 64))).any())
            self.assertTrue(soil.trusted(G, SLOPE * 0 + G, built)[34:56, 63].all())

    def test_a_pit_open_to_the_sky_stays(self):
        pit = house()
        G = SLOPE.copy()
        G[pit] -= 2.5
        g = soil.fill(G, soil.trusted(G, G, np.zeros((N, N), bool)))
        np.testing.assert_array_equal(g, G)

    def test_ground_under_trees_is_kept(self):
        S = SLOPE + 8 + RNG.normal(0, 1.2, (N, N)).astype(np.float32)
        self.assertTrue(soil.trusted(SLOPE, S, np.zeros((N, N), bool)).all())


class Paved(unittest.TestCase):
    ROAD = {
        "at": np.array([[10.0, 20.0], [20, 20], [30, 20], [40, 20]]),
        "normal": np.array([[0.0, 1.0]] * 4),
        "left": np.full(4, 4.0),
        "right": np.full(4, 3.0),
        "place": np.array([0, 0, 0, 1]),
    }

    def test_a_street_covers_its_width_and_stops_at_a_bridge(self):
        m = soil.paved([self.ROAD], 0, 0, 60)
        self.assertTrue(m[18:23, 11:29].all())
        self.assertFalse(m[26:].any() or m[:15].any() or m[:, 33:].any())

    def test_a_drive_over_a_covered_pit_proves_nothing_a_street_under_trees_does(self):
        G = np.zeros((60, 60), np.float32)
        S = G + 4
        S[:, :20] = 0
        road = lambda small: soil.opened([{**self.ROAD, "small": small}], G, S, 0, 0)
        self.assertTrue(road(True)[18:23, 12:19].all())
        self.assertFalse(road(True)[:, 21:].any())
        S[18:23, 25] = 0
        self.assertFalse(road(True)[:, 21:].any())
        self.assertTrue(road(False)[18:23, 12:29].all())

    def test_a_street_down_a_hill_is_real_and_one_through_a_cellar_is_not(self):
        at = np.c_[np.arange(0, 80, 2.0), np.zeros(40)]
        hill = 70 - 0.12 * at[:, 0]
        self.assertTrue(soil.driven(hill, at).all())
        car = hill.copy()
        car[20:22] += 1.6
        self.assertTrue(soil.driven(car, at).all())
        pit = np.full(40, 70.0)
        pit[15:25] -= 4
        bad = ~soil.driven(pit, at)
        self.assertTrue(bad[15:25].all())
        self.assertFalse(bad[:14].any() or bad[26:].any())
        G = np.full((60, 60), 70.0, np.float32)
        G[:, 18:26] = 66
        road = {
            "at": np.c_[np.arange(4, 56, 2.0), np.full(26, 20.0)],
            "normal": np.tile([0.0, 1.0], (26, 1)),
            "left": np.full(26, 4.0),
            "right": np.full(26, 3.0),
            "place": np.zeros(26, int),
            "small": False,
        }
        m = soil.opened([road], G, G + 3, 0, 0)
        self.assertFalse(m[18:23, 20:24].any())
        self.assertTrue(m[18:23, 6:14].all())
        G = np.full((60, 60), 70.0, np.float32)
        G[22:] = 62
        m = soil.opened([road], G, G + 3, 0, 0)
        self.assertTrue(m[18:22, 8:50].all())
        self.assertFalse(m[22:].any())

    def test_a_street_between_high_banks_is_no_building_pit(self):
        G = np.full((90, 90), 10.0, np.float32)
        G[:, 30:44] = 6
        S = G.copy()
        S[:, 30:35] += 6
        built = np.zeros((90, 90), bool)
        built[:, 18:28] = True
        S[built] += 9
        street = np.zeros((90, 90), bool)
        street[:, 36:43] = True
        self.assertFalse(soil.trusted(G, S, built)[20:70, 37:42].any())
        self.assertTrue(soil.trusted(G, S, built, np.False_, street)[20:70, 37:42].all())


class Bank(unittest.TestCase):
    def test_only_a_steep_and_tall_slope_is_a_bank(self):
        ramp = lambda tilt, long: 60 + np.clip(U - 30, 0, long) * tilt
        at = (48, 34)
        for tilt, long, bank in ((0.5, 8, True), (0.3, 8, True), (0.15, 20, False), (0.5, 1.5, False)):
            self.assertEqual(bool(soil.bank(ramp(tilt, long))[at]), bank, (tilt, long))


class Floors(unittest.TestCase):
    def setUp(self):
        self.kept = soil.drawn

    def tearDown(self):
        soil.drawn = self.kept

    def test_no_floor_lies_under_its_pavement(self):
        for rise in (0, 0.02, 0.05, 0.08):
            soil.drawn = lambda p: 60 + np.asarray(p)[:, 0] * rise
            for a, b in (((0, 0), (40, 0)), ((40, 0), (0, 0)), ((0, 0), (9, 0)), ((0, 0), (1.2, 0))):
                parts = soil.floors(a, b)
                np.testing.assert_allclose(parts[0][0], a)
                np.testing.assert_allclose(parts[-1][1], b)
                for p, q, foot, steep, low in parts:
                    ground = 60 + np.linspace(p[0], q[0], 50) * rise
                    self.assertLessEqual(low, ground.min() + 0.03)
                    self.assertGreaterEqual(foot + 0.05, ground.max())
                    if np.hypot(*(np.array(q) - p)) >= 6:
                        self.assertFalse(steep)
                    if not steep:
                        self.assertLessEqual(foot + 0.05 - ground.min(), 0.3 + 1e-6)

    def test_a_level_wall_stays_in_one_piece(self):
        soil.drawn = lambda p: np.full(len(p), 60.0)
        self.assertEqual(len(soil.floors((0, 0), (40, 0))), 1)


class Seams(unittest.TestCase):
    def test_neighbouring_chunks_agree_on_open_ground(self):
        P, T = soil.world()[:2]
        wide = 2 * soil.PAD
        for x, y in ((0, 0), (-1, 0)):
            a, b = soil.chunk(x, y)[0], soil.chunk(x + 1, y)[0]
            x0, y0, n = (x + 1) * soil.CHUNK - soil.PAD, y * soil.CHUNK - soil.PAD, a.shape[0]
            off = soil.raster([P[k][1] for k in T.query(soil.shapely.box(x0, y0, x0 + n, y0 + n))], x0, y0, n)[:, :wide]
            both = abs(a[:, -wide:] - b[:, :wide])
            self.assertLess(both[~off].max(), 0.06, (x, y))


if __name__ == "__main__":
    unittest.main()
