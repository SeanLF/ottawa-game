import unittest, json, shapely, sources
from land import local

HOME = (0, 0)
OUT = (121, 24)


class Sources(unittest.TestCase):
    def test_same_features_as_the_old_file_downtown(self):
        old = {f["id"]: f for f in json.loads((sources.KEEP.parent / "ov_building.geojson").read_text())["features"]}
        new = {f["id"]: f for f in sources.near("building", *HOME)}
        inside = [
            k
            for k, f in old.items()
            if 0 <= shapely.from_geojson(json.dumps(f["geometry"])).centroid.x + 75.69 < 0.01
            and abs(shapely.from_geojson(json.dumps(f["geometry"])).centroid.y - 45.4275) < 0.004
        ]
        self.assertGreater(len(inside), 200)
        self.assertFalse([k for k in inside if k not in new], "a building of the old file is missing")
        for k in inside[:50]:
            self.assertTrue(
                shapely.from_geojson(json.dumps(old[k]["geometry"])).equals_exact(
                    shapely.geometry.shape(new[k]["geometry"]), 1e-7
                )
            )
            a, b = old[k]["properties"], new[k]["properties"]
            self.assertEqual(
                {q: a.get(q) for q in ("height", "num_floors", "class", "subtype")},
                {q: b.get(q) for q in ("height", "num_floors", "class", "subtype")},
            )
            self.assertEqual((a.get("names") or {}).get("primary"), (b.get("names") or {}).get("primary"))
            self.assertEqual(a["sources"][0]["record_id"], b["sources"][0]["record_id"])

    def test_neighbours_see_the_same_whole_feature(self):
        west = {f["id"]: f["geometry"] for f in sources.near("segment", 15, 3)}
        east = {f["id"]: f["geometry"] for f in sources.near("segment", 16, 3)}
        both = west.keys() & east.keys()
        self.assertGreater(len(both), 50)
        self.assertTrue(all(west[k] == east[k] for k in both))

    def test_a_block_and_its_square_share_one_answer(self):
        self.assertIs(sources.near("place", 1, 1), sources.near("place", 14, 15))

    def test_chapel_hill_south_has_a_town(self):
        self.assertGreater(len(sources.near("building", *OUT)), 1500)
        names = {(f["properties"].get("names") or {}).get("primary") for f in sources.near("segment", *OUT)}
        self.assertGreater(len(names), 40)

    def test_streets_meet_in_shared_nodes(self):
        e = sources.osm(15000, 2500, 16500, 4000)["elements"]
        ways = [w for w in e if w["type"] == "way"]
        self.assertGreater(len(ways), 100)
        self.assertTrue(all(len(w["nodes"]) == len(w["geometry"]) for w in ways))
        count = {}
        for w in ways:
            for n in set(w["nodes"]):
                count[n] = count.get(n, 0) + 1
        self.assertGreater(sum(v > 1 for v in count.values()), 50)
        self.assertTrue(any(n["tags"] for n in e if n["type"] == "node"))


if __name__ == "__main__":
    unittest.main()
