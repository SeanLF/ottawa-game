import collections, unittest, numpy as np
import check


def city(walls):
    c = object.__new__(check.City)
    c.origin = np.array([0, 0])
    c.ground = np.full((65, 65), 60.0, np.float32)
    c.level = np.full((65, 65), np.nan, np.float32)
    c.solid = np.zeros((128, 128), np.uint8)
    c.has = np.ones((128, 128), np.uint8)
    c.decks, c.shape = [], []
    c.counts = {}
    c.walls = np.array(walls, float)
    c.trees, c.things, c.shrubs = np.zeros((0, 6)), np.zeros((0, 7)), np.zeros((0, 8))
    return c


def wall(y, door, down=-3.0):
    return [40, y, 30, y, 0, 70, door - 0.05, 0, 0, 0, 0, 10, down]


class Walls(unittest.TestCase):
    def found(self, y):
        return {k: len(v) for k, v in check.stand(city([wall(y, 59.5)])).items() if v}

    def test_a_door_under_its_pavement_is_found(self):
        self.assertEqual(self.found(60), {"front.sunk": 1, "stand.building": 1})

    def test_a_wall_is_judged_when_its_own_house_covers_the_cell_in_front(self):
        c = city([wall(60, 59.5)])
        c.solid[50:61, 25:45] = 1
        got = check.stand(c)
        self.assertEqual(len(got["front.sunk"]), 1)

    def test_a_wall_against_another_house_is_not_judged(self):
        c = city([wall(60, 59.5)])
        c.solid[50:70, 25:45] = 1
        got = check.stand(c)
        self.assertEqual(len(got["front.sunk"]), 0)

    def test_a_house_over_a_cliff_with_an_open_underside_is_found(self):
        for down, open_ in ((-3.0, 1), (-9.0, 0)):
            c = city([wall(60, 60.05, down)])
            c.ground[28:33] = 54
            self.assertEqual(len(check.stand(c)["stand.open"]), open_)

    def test_a_wall_beyond_the_built_blocks_is_not_judged(self):
        self.assertEqual(self.found(140), {})


class Band(unittest.TestCase):
    def deck(self, rim):
        return {
            "name": "B",
            "rings": [[[0, -8], [30, -8], [30, 8], [0, 8], [0, -8]]],
            "ends": [[30, 0, 1, 0, 7, "secondary"]],
            "v": [
                v
                for x, y in ((0, -8), (24, -8), (30, -8), (30, 0), (30, 8), (24, 8), (0, 8), (24, 0), (0, 0))
                for v in (x, y, 9, rim(x, y))
            ],
            "t": [0, 1, 7, 0, 7, 8, 8, 7, 5, 8, 5, 6, 1, 2, 3, 1, 3, 7, 7, 3, 4, 7, 4, 5],
        }

    def test_sidewalk_across_the_street_is_named(self):
        got, n = check.bands([self.deck(lambda x, y: min(x, 30 - x, 8 - abs(y)))])
        self.assertEqual((len(got), n), (1, 1))
        self.assertAlmostEqual(got[0][0], 2.4, delta=0.4)

    def test_sidewalk_along_the_sides_only_is_right(self):
        self.assertEqual(check.bands([self.deck(lambda x, y: 8 - abs(y))]), ([], 1))


class Ledge(unittest.TestCase):
    D = {
        "name": "B",
        "rings": [[[0, -8, 9], [30, -8, 9], [30, 8, 9], [0, 8, 9], [0, -8, 9]]],
        "ends": [[30.0, 0.0, 1.0, 0.0, 7.0, "secondary"]],
    }

    def test_an_open_step_is_named(self):
        got, n = check.ledges([self.D], lambda p: np.full(len(p), 8.9), None)
        self.assertEqual((len(got), n), (1, 1))
        self.assertAlmostEqual(got[0][0], 0.1)

    def test_a_ramp_closes_it(self):
        self.assertEqual(check.ledges([self.D], lambda p: np.full(len(p), 8.9)), ([], 1))

    def test_two_centimetres_are_no_step(self):
        self.assertEqual(check.ledges([self.D], lambda p: np.full(len(p), 8.98), None)[0], [])


if __name__ == "__main__":
    unittest.main()
