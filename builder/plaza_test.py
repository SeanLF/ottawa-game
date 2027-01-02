import unittest

import numpy as np
import shapely

import plaza


def road(*p, wide=8.0, way="secondary"):
    return {"line": [[*q, 9.0] for q in p], "wide": wide, "lanes": 2, "way": way}


def deck(ring, roads, ends, **more):
    r = [[*p, 9.0, 3.0] for p in ring]
    v, t = [], []
    for g in shapely.get_parts(shapely.constrained_delaunay_triangles(shapely.Polygon(ring))):
        o = len(v) // 4
        v += [c for p in list(g.exterior.coords)[:3] for c in (*p, 9.0, 0.0)]
        t += [o, o + 1, o + 2]
    d = {"name": "", "rings": [r], "v": v, "t": t, "roads": roads, "ends": ends, "aprons": [], **more}
    E = plaza.edges(d)
    d["v"][3::4] = plaza.away(E, 1, np.reshape(v, (-1, 4))[:, :2]).tolist()
    return d


def rim(d, x, y, row=None):
    v = np.reshape(d["v"], (-1, 4))
    for k in np.reshape(d["t"], (-1, 3)):
        c = v[k]
        w = np.linalg.solve(np.vstack([c[:, :2].T, np.ones(3)]), [x, y, 1])
        if w.min() > -1e-6:
            return float(w @ c[:, 3])


class Asphalt(unittest.TestCase):
    def test_a_square_beside_the_road_is_no_asphalt(self):
        got = plaza.asphalt(shapely.box(0, -7, 60, 25), [road((0, 0), (60, 0))])
        self.assertTrue(got.contains(shapely.box(5, 8, 55, 24)))
        self.assertFalse(got.intersects(shapely.box(0, -3.9, 60, 3.9)))

    def test_a_bridge_as_wide_as_its_road_stays_as_it_is(self):
        self.assertTrue(plaza.asphalt(shapely.box(0, -7, 60, 9), [road((0, 0), (60, 0))]).is_empty)

    def test_the_room_between_roads_of_a_junction_stays_asphalt(self):
        self.assertTrue(
            plaza.asphalt(
                shapely.box(0, -4, 60, 20),
                [road((0, 0), (60, 0)), road((0, 16), (60, 16)), road((0, 0), (0, 16)), road((60, 0), (60, 16))],
            ).is_empty
        )

    def test_a_deck_without_a_road_for_cars_has_no_square(self):
        self.assertTrue(plaza.asphalt(shapely.box(0, 0, 60, 60), []).is_empty)


class Runs(unittest.TestCase):
    def test_a_speck_of_edge_in_a_street_is_open_and_a_speck_of_street_in_an_edge_is_shut(self):
        self.assertEqual(
            plaza.runs([1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 0, 0], np.array([1, 1, 1, 0.5, 1, 1, 1, 1, 1, 0.3, 1, 1]))
            .astype(int)
            .tolist(),
            [1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0],
        )

    def test_an_island_of_two_metres_stays(self):
        on = [1, 1, 0, 0, 1, 1]
        self.assertEqual(plaza.runs(on, np.ones(6)).astype(int).tolist(), on)


class Split(unittest.TestCase):
    def test_no_corner_lies_on_the_side_of_a_larger_triangle(self):
        v = np.array([[0, 0, 1, 0], [10, 0, 2, 0], [10, 10, 3, 0], [0, 10, 2, 0.0]])
        at = shapely.Point(1, 9)
        w, t = plaza.split(v, [[0, 1, 2], [0, 2, 3]], lambda c: shapely.dwithin(at, shapely.polygons(c), 1.0))
        self.assertGreater(len(w), 8)
        self.assertAlmostEqual(shapely.area(shapely.polygons(w[t][:, :, :2])).sum(), 100)
        for k in t:
            for a, b in zip(k, np.roll(k, -1)):
                side = shapely.LineString([w[a, :2], w[b, :2]])
                self.assertEqual(
                    [i for i in range(len(w)) if i not in (a, b) and side.distance(shapely.Point(w[i, :2])) < 1e-9], []
                )
        np.testing.assert_allclose(w[:, 2], 1 + (w[:, 0] + w[:, 1]) / 10)


class Settled(unittest.TestCase):
    ENDS = [[0.0, 0.0, -1.0, 0.0, 4.0, "secondary"], [60.0, 0.0, 1.0, 0.0, 4.0, "secondary"]]

    def square(self):
        return deck(
            [(0, -7), (60, -7), (60, 7), (55, 30), (5, 30), (0, 7), (0, -7)], [road((0, 0), (60, 0))], self.ENDS
        )

    def test_the_kerb_runs_along_the_road_and_the_square_is_paved(self):
        d = plaza.settled(self.square())
        self.assertGreater(rim(d, 30, 2), plaza.WALK)
        self.assertAlmostEqual(rim(d, 30, 4.2), plaza.WALK, delta=0.4)
        [self.assertLess(rim(d, x, y), plaza.WALK - 0.3) for x, y in ((30, 8), (30, 20), (12, 24), (30, 27.6))]

    def test_the_distance_from_the_edge_is_kept_for_the_other_cities(self):
        d = plaza.settled(self.square())
        self.assertEqual(len(d["edge"]), len(d["v"]) // 4)
        self.assertGreater(max(d["edge"]), plaza.WALK + 1)

    def test_twice_is_as_good_as_once(self):
        d = plaza.settled(self.square())
        again = plaza.settled(d)
        [self.assertAlmostEqual(rim(again, x, y), rim(d, x, y), delta=0.3) for x, y in ((30, 2), (30, 8), (30, 20))]

    def test_a_motorway_and_a_plain_bridge_are_not_touched(self):
        d = self.square()
        d["roads"][0]["way"] = "motorway"
        self.assertIs(plaza.settled(d), d)
        d = deck([(0, -7), (60, -7), (60, 7), (0, 7), (0, -7)], [road((0, 0), (60, 0))], self.ENDS)
        self.assertIs(plaza.settled(d), d)

    def test_a_thorn_goes_and_what_is_measured_along_the_edge_moves(self):
        d = deck(
            [(0, -7), (60, -7), (60, 7), (30.5, 7), (30.2, 10), (30, 7), (0, 7), (0, -7)],
            [road((0, 0), (60, 0))],
            self.ENDS,
            open=[[90.0, 100.0], [120.0, 130.0]],
        )
        got = plaza.pruned(d)
        self.assertAlmostEqual(plaza.shape(got).area, 840)
        self.assertAlmostEqual(got["open"][0][0], 90)
        self.assertLess(got["open"][1][0], 115)


if __name__ == "__main__":
    unittest.main()
