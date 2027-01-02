import unittest

import numpy as np

from retouch import retouch, seed
from squares import DECKS, EDGE, GLAZED, HALL, MODEL, UNIT, wall_of


class Retouch(unittest.TestCase):
    def row(self, x, y, own, kind):
        return [
            round((x + EDGE) * UNIT),
            round((y + EDGE) * UNIT),
            4000,
            2000,
            0,
            9 * 50,
            9 * 50,
            0,
            3 | kind << 8,
            0,
            *seed(own),
        ]

    def test_only_the_named_buildings_get_another_wall(self):
        rows = [
            self.row(100, 100, 11, 4),
            self.row(300, 100, 12, 0),
            self.row(500, 100, 13, 4),
            self.row(900, 900, 12, 1),
            self.row(700, 100, 14, 5),
        ]
        head = np.zeros(64, "<u2").tobytes()
        raw = head + np.array(rows, "<u2").tobytes()
        box = lambda x, y: (x - 20, y - 20, x + 20, y + 20)
        out, done = retouch(
            raw,
            [0, 0, 0, 0, 0, 0, 5],
            4096,
            [
                (11, "hangar", 3000, box(100, 100)),
                (12, "public", 3000, box(300, 100)),
                (13, "parking", 3000, box(500, 100)),
                (14, "public", 3000, box(700, 100)),
            ],
            {12: MODEL, 14: GLAZED},
        )
        t = np.frombuffer(out[len(head) :], "<u2").reshape(-1, 12)
        self.assertEqual((t[:, 8] >> 8).tolist(), [HALL, MODEL, DECKS, 1, GLAZED])
        self.assertEqual((t[:, 8] & 255).tolist(), [3] * 5)
        self.assertEqual(done, {11: 1, 12: 1, 13: 1, 14: 1})
        self.assertEqual(np.delete(t, 8, 1).tolist(), np.delete(np.array(rows), 8, 1).tolist())

    def test_a_garage_a_hall_and_a_small_shed(self):
        self.assertEqual(
            [
                wall_of("parking", 900, 9, 1, 0),
                wall_of("parking", 900, 3, 1, 0) == DECKS,
                wall_of("hangar", 900, 9, 1, 0),
                wall_of("hangar", 80, 4, 1, 0) == HALL,
                wall_of("commercial", 5000, 8, 1, 0),
                wall_of("commercial", 5000, 40, 1, 0) == HALL,
            ],
            [DECKS, False, HALL, False, HALL, False],
        )


if __name__ == "__main__":
    unittest.main()
