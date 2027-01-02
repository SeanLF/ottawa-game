import json
import math
import unittest

import numpy as np
import shapely

from airport import BRIDGES, DOOR, LONG, berths, stands

HALL = shapely.box(-60, 0, 60, 30)
APRON = shapely.box(-200, -200, 200, 0)


class Berths(unittest.TestCase):
    def test_the_front_left_door_is_where_the_bridge_ends(self):
        ((x, y, turn),) = berths([[0, 0, 0, -30, 8]], HALL, APRON)
        nose = np.array([math.cos(turn), math.sin(turn)])
        left = np.array([-nose[1], nose[0]])
        self.assertAlmostEqual(nose[1], 1)
        door = np.array([x, y]) + nose * DOOR[0] + left * DOOR[1]
        self.assertLess(np.hypot(*(door - [0, -30])), 1.5)
        self.assertLess(y + LONG / 2, 0)

    def test_two_bridges_too_close_together_serve_one_plane(self):
        self.assertEqual(len(berths([[0, 0, 0, -30, 8], [22, 0, 22, -30, 8], [70, 0, 70, -30, 8]], HALL, APRON)), 2)

    def test_a_stand_without_a_bridge_keeps_clear_of_the_planes_at_the_bridges(self):
        at = berths([[0, 0, 0, -30, 8]], HALL, APRON)
        self.assertEqual(stands([(5, 0)], HALL, APRON, at), [])
        self.assertEqual(len(stands([(55, 0)], HALL, APRON, at)), 1)

    def test_no_plane_of_the_real_airport_lies_under_a_bridge(self):
        file = BRIDGES.parent / "page/models/far/airport-2.json"
        if not file.exists():
            self.skipTest("no airport built")
        d = json.loads(file.read_text())
        tubes = [shapely.LineString([b[:2], b[2:4]]) for b in json.loads(BRIDGES.read_text())["bridges"]]
        for x, y, turn in d["seats"] + d["parked"]:
            hull = shapely.LineString([(x + math.cos(turn) * s, y + math.sin(turn) * s) for s in (-18, 18)])
            self.assertGreater(min(hull.distance(t) for t in tubes), 3, (x, y))


if __name__ == "__main__":
    unittest.main()
