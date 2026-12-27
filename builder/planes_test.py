import io
import json
import unittest
import urllib.error

import planes

HELD = dict(planes.held)
jet = {
    "hex": "c00001",
    "t": "A21N",
    "category": "A3",
    "alt_baro": 17150,
    "alt_geom": 16700,
    "gs": 268.4,
    "track": 90.0,
    "track_rate": 3.0,
    "geom_rate": 3936,
    "lat": 45.32,
    "lon": -75.67,
    "seen_pos": 0.1,
}


class Planes(unittest.TestCase):
    def setUp(self):
        planes.held.clear()
        planes.held.update(HELD)
        self.asked = 0

    def feed(self):
        self.asked += 1
        return {"ac": [jet]}

    def test_a_plane_flying_east_moves_east_in_metres(self):
        n, k, x, y, up, vx, vy, climb, turn, age = planes.pack({"ac": [jet]}, 1)[0]
        self.assertEqual(k, 0)
        self.assertAlmostEqual(vx, 268.4 * 0.514444, delta=0.1)
        self.assertLess(abs(vy), 3)
        self.assertAlmostEqual(up, 16700 * 0.3048 + 34, delta=0.1)
        self.assertAlmostEqual(climb, 20, delta=0.1)
        self.assertLess(turn, 0)
        self.assertLess(abs(x - 2000), 200)
        self.assertLess(abs(y + 11200), 200)

    def test_a_parked_plane_has_no_height_and_a_helicopter_is_left_out(self):
        rows = planes.pack(
            {
                "ac": [
                    {**jet, "alt_baro": "ground", "alt_geom": None, "gs": 0, "track": None},
                    {**jet, "category": "A7"},
                ]
            },
            1,
        )
        self.assertEqual(len(rows), 1)
        self.assertIsNone(rows[0][4])
        self.assertEqual(rows[0][5:7], [0, 0])

    def test_the_answer_names_no_aircraft(self):
        self.assertNotIn("c00001", json.dumps(planes.pack({"ac": [{**jet, "flight": "ABC123", "r": "C-GABC"}]}, 1)))

    def test_never_more_than_one_question_in_15_seconds_nor_500_a_day(self):
        start = planes.DAY * 20000
        times = []

        def feed():
            times.append(now)
            return {"ac": []}

        for k in range(planes.DAY):
            now = start + k
            planes.planes(feed, lambda: now)
        self.assertGreaterEqual(min(b - a for a, b in zip(times, times[1:])), 15)
        self.assertLess(len(times), 500)

    def test_five_quiet_minutes_after_too_many(self):
        def refuse():
            self.asked += 1
            raise urllib.error.HTTPError("u", 429, "slow down", {}, io.BytesIO())

        for k in range(300):
            planes.planes(refuse, lambda: 1e6 + k)
        self.assertEqual(self.asked, 1)
        planes.planes(refuse, lambda: 1e6 + 301)
        self.assertEqual(self.asked, 2)

    def test_old_news_is_not_called_live(self):
        self.assertTrue(json.loads(planes.planes(self.feed, lambda: 1e6))["live"])

        def broken():
            raise OSError("away")

        for k in range(1, 200, 10):
            last = planes.planes(broken, lambda: 1e6 + k)
        self.assertFalse(json.loads(last)["live"])


if __name__ == "__main__":
    unittest.main()
