import gzip
import json
import unittest

import numpy as np

from squares import CELL, EDGE, LARGE, LOOSE, OUT, ROAD, SIDE, TABLE, UNIT, WALK, street

INDEX = json.loads((OUT / "pieces.json").read_text())
SIDES = {"wide": SIDE, "near": SIDE // 2}
ALL = [(k, r) for k in SIDES for r in INDEX[k]]


def parts(kind, row):
    a, b, lines, streets, land, hard, houses, trees, crowns, start, top = row
    raw = gzip.decompress((OUT / f"{kind}_{a}_{b}.bin").read_bytes())
    at = 0
    out = {}
    for k, t, n in (
        ("cells", "<u2", (SIDES[kind] // CELL) ** 2),
        ("lines", "<u2", lines * 6),
        ("land", "<u2", land * 2),
        ("hard", "<u2", hard * 4),
        ("table", "<u2", -(-houses // TABLE) * TABLE * 12),
        ("trees", "<u2", trees * 4),
        ("high", "<i2", 128 * 128 * (kind == "near")),
        ("tone", "u1", land * 4),
        ("crowns", "u1", crowns),
    ):
        v = np.frombuffer(raw, t, n, at)
        out[k] = v
        at += v.nbytes
    out["table"] = out["table"].reshape(-1, 12)[:houses]
    return out, len(raw) - at


size = lambda t: np.maximum(np.maximum(t[:, 2], t[:, 3]) * 0.0035, (t[:, 5].astype(int) - t[:, 4]) * 0.02)


def one(kind, a, b):
    return parts(kind, next(r for r in INDEX[kind] if r[:2] == [a, b]))[0]


class Squares(unittest.TestCase):
    def test_only_what_is_seen_from_above_is_drawn(self):
        for tags in (
            {"highway": "primary", "tunnel": "yes"},
            {"highway": "footway", "layer": "-1"},
            {"highway": "corridor"},
            {"highway": "proposed"},
            {"railway": "abandoned"},
            {"highway": "footway", "indoor": "yes"},
        ):
            self.assertIsNone(street(tags), tags)
        self.assertEqual(street({"highway": "residential"}), (ROAD, 8.5, 1))
        self.assertEqual(street({"highway": "primary", "lanes": "4"})[1], 15)
        self.assertEqual(street({"highway": "path", "surface": "asphalt"})[0], WALK)
        self.assertEqual(street({"highway": "path"})[0], LOOSE)
        self.assertEqual(street({"highway": "service", "service": "driveway"})[2], 2)

    def test_every_file_holds_exactly_what_the_index_says(self):
        for k, r in ALL[::3]:
            self.assertEqual(parts(k, r)[1], 0, (k, r[:2]))

    def test_every_piece_has_rows_of_its_own_in_the_table(self):
        at = 0
        for k, r in ALL:
            self.assertEqual(r[9], at, (k, r[:2]))
            at += -(-r[6] // TABLE)
        self.assertEqual(at, INDEX["rows"])

    def test_a_cell_holds_its_own_houses_the_largest_first(self):
        for k, r in (("wide", [0, -1]), ("near", [0, -1]), ("near", [6, 1])):
            p = one(k, *r)
            t, n, at = p["table"], SIDES[k] // CELL, 0
            self.assertEqual(int(p["cells"].sum()), len(t))
            for c, count in enumerate(p["cells"].tolist()):
                h = t[at : at + count]
                at += count
                x, y = h[:, 0] / UNIT - EDGE, h[:, 1] / UNIT - EDGE
                self.assertTrue(
                    (np.abs(x - (c % n + 0.5) * CELL) <= CELL / 2 + 0.1).all()
                    and (np.abs(y - (c // n + 0.5) * CELL) <= CELL / 2 + 0.1).all()
                )
                s = size(h)
                self.assertTrue((np.diff(s) <= 0.03).all())

    def test_large_houses_belong_to_the_view_and_small_ones_to_the_place(self):
        self.assertGreater(size(one("wide", 0, -1)["table"]).min(), LARGE - 0.05)
        self.assertLess(size(one("near", 0, -1)["table"]).max(), LARGE + 0.05)

    def test_houses_of_a_suburb_have_walls_and_a_roof(self):
        t = np.vstack([one("wide", 3, 0)["table"], one("near", 6, 1)["table"]])
        homes = t[:, 8] >> 8 == 1
        self.assertGreater(homes.sum(), 1000)
        self.assertGreater(((t[homes, 7] & 32767) > 0).mean(), 0.7)
        self.assertTrue((t[homes, 5] > t[homes, 4]).all())

    def test_the_view_has_main_roads_only(self):
        self.assertLess(sum(r[2] for r in INDEX["wide"]), 0.1 * sum(r[2] for r in INDEX["near"]))

    def test_one_ground_across_the_edge_of_two_pieces(self):
        z = lambda a, b: np.cumsum(one("near", a, b)["high"].reshape(128, 128), 1) / 50 + 20
        w, e = z(5, 0), z(6, 0)
        self.assertLess(np.median(np.abs(w[:, -1] - e[:, 0])), 0.6)


if __name__ == "__main__":
    unittest.main()
