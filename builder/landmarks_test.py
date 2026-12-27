"""sh py.sh landmarks_test.py: every landmark whose outline we have stands with its towers, porticos and roof, and no door lies under its pavement."""

import collections, json, unittest, landmarks as L

ROWS = [
    r
    for r in json.loads((L.HERE / "landmarks.json").read_text())["landmarks"]
    if r["name"] not in L.MODELLED and "wait" not in r
]


class Landmarks(unittest.TestCase):
    @classmethod
    def setUpClass(c):
        B = L.ours()
        c.have = [r for r in ROWS if "osm" in r and int(r["osm"].split("/")[1]) in B]
        c.out = {r["name"]: r for r in L.made(ROWS, B)[0]}

    def test_every_row_with_an_outline_is_there(self):
        self.assertEqual({r["name"] for r in self.have}, set(self.out))

    def test_towers_and_porticos_are_all_there(self):
        for r in self.have:
            o = self.out[r["name"]]
            self.assertEqual(
                (len(r.get("towers", [])), len(r.get("porticos", []))),
                (len(o["towers"]), len(o["porticos"])),
                r["name"],
            )

    def test_every_body_has_a_roof_over_all_of_its_ground(self):
        for n, o in self.out.items():
            for p in o["parts"]:
                ground = L.shapely.Polygon(p["ring"], p["holes"]).area
                over = sum(
                    abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2
                    for a, b, c in p["tris"] + p["deck"] + p["glass"]
                )
                self.assertLess(abs(over - ground), 0.03 * ground + 1, (n, p["part"]))

    def test_a_steep_roof_rises(self):
        for n, o in self.out.items():
            for p in o["parts"]:
                if p["kind"] in ("nave", "gable", "hip", "chateau", "mansard"):
                    self.assertGreater(p["top"], p["eaves"] + 0.5, (n, p["part"]))

    def test_no_two_towers_share_a_spot(self):
        for n, o in self.out.items():
            for k, a in enumerate(o["towers"]):
                for b in o["towers"][:k]:
                    self.assertGreater(L.math.dist(a["at"], b["at"]), 0.4 * (a["size"] + b["size"]) - 0.1, n)

    def test_no_door_is_sunk(self):
        for n, o in self.out.items():
            for d in o["doors"]:
                self.assertGreaterEqual(d["from"], d["ground"], n)

    def test_every_wall_says_photo_or_guess(self):
        for r in L.json.loads((L.HERE / "landmarks.json").read_text())["landmarks"]:
            if r["name"] in {o["name"] for o in self.out.values()}:
                self.assertIn(r.get("wall"), ("photo", "guess"), r["name"])
                if r["wall"] == "photo":
                    self.assertIn("photo", r.get("seen", ""), r["name"])


if __name__ == "__main__":
    unittest.main()
