import unittest

import numpy as np
import shapely

import bridges
import soil


class Through(unittest.TestCase):
    def test_a_path_under_a_deck_runs_straight_between_its_two_mouths(self):
        n = 80
        g = np.full((n, n), 60.0, np.float32)
        g[:, :] = np.linspace(50, 54, n)[None]
        lost = np.zeros((n, n), bool)
        lost[:, 30:50] = True
        g[lost] = 61
        way = shapely.LineString([(0, 40), (80, 40)])
        part = shapely.LineString([(28, 40), (52, 40)])
        now = soil.through(g.copy(), lost, [(way, part, 3.0)], 0, 0)
        row = now[40, 26:54]
        self.assertLess(abs(np.diff(row)).max(), 0.12)
        self.assertEqual(now[10, 40], 61)


class Ends(unittest.TestCase):
    def setUp(self):
        self.kept = soil.standing
        soil.standing = lambda p: (
            60 + np.asarray(p)[:, 0] * 0.01 - 6 * ((np.asarray(p)[:, 0] > 4) & (np.asarray(p)[:, 0] < 116))
        )

    def tearDown(self):
        soil.standing = self.kept

    def deck(self, lift):
        x0, y0 = -6.0, -10.0
        yy, xx = np.mgrid[0:20, 0:132]
        z = np.full(xx.shape, 60.0 + lift)
        q = shapely.box(0, -5, 120, 5)
        ends = [
            {"at": np.array([0.0, 0.0]), "way": np.array([-1.0, 0.0]), "half": 5.0},
            {"at": np.array([120.0, 0.0]), "way": np.array([1.0, 0.0]), "half": 5.0},
        ]
        return bridges.pinned((x0, y0, z, None, None), q, ends)

    def test_a_deck_meets_the_street_at_both_ends_and_keeps_its_middle(self):
        for lift in (-0.5, 0.4, 1.5):
            c = self.deck(lift)
            end = bridges.at(c, [[0.5, -3], [0.5, 3], [119.5, 0]])
            np.testing.assert_allclose(end, [60, 60, 61.2], atol=0.12)
            self.assertAlmostEqual(float(bridges.at(c, [[60, 0]])[0]), 60 + lift, delta=0.05)

    def test_the_way_down_to_the_street_is_no_steeper_than_a_street(self):
        c = self.deck(1.5)
        row = bridges.at(c, np.c_[np.arange(1, 119, 1.0), np.zeros(118)])
        self.assertLess(abs(np.diff(row)).max(), 0.13)


class Supports(unittest.TestCase):
    s = np.arange(0, 450, 9.0)

    def test_a_truss_stands_under_its_towers_its_joint_and_its_ends(self):
        tall = 11 + 7 * np.exp(-(((self.s - 190) / 25) ** 2)) + 7 * np.exp(-(((self.s - 360) / 25) ** 2))
        tall[12] = 3
        got = bridges.supports(self.s, tall)
        self.assertEqual(len(got), 5)
        [self.assertLess(min(abs(np.array(got) - v)), 10, v) for v in (0, 108, 190, 360, 441)]

    def test_a_low_truss_gets_shorter_spans(self):
        self.assertLessEqual(np.diff(bridges.supports(self.s, np.full(len(self.s), 7.0))).max(), 77.1)

    def test_a_bridge_without_steel_gets_none(self):
        self.assertEqual(bridges.supports(self.s, np.zeros(len(self.s))), [])


class Whole(unittest.TestCase):
    Q = lambda self, w, h: shapely.box(0, 0, 80, 30).difference(shapely.box(10, 10, 10 + w, 10 + h))

    def test_a_gap_left_by_joining_two_outlines_is_closed(self):
        self.assertEqual(len(bridges.closed(self.Q(3.3, 3.4)).interiors), 0)

    def test_the_long_opening_between_two_carriageways_stays(self):
        self.assertEqual(len(bridges.closed(self.Q(40, 2)).interiors), 1)


class Rims(unittest.TestCase):
    Q = shapely.box(0, -10, 60, 10)
    V = np.array([[59.0, 0], [59, 9], [30, 0], [30, 9], [1, 0]])

    def test_a_street_comes_in_without_an_edge_and_the_sides_keep_theirs(self):
        self.assertEqual(
            bridges.rims(self.Q, self.V, [(60.0, 0.0, 1.0, 0.0, 7.0, "secondary")]).round().tolist(), [10, 1, 10, 1, 1]
        )

    def test_a_slanted_end_opens_too(self):
        q = shapely.Polygon([(0, -10), (56, -10), (64, 10), (0, 10)])
        self.assertGreater(
            bridges.rims(q, np.array([[57.0, -4.0], [61.0, 4.0]]), [(60.0, 0.0, 1.0, 0.0, 7.0, "secondary")]).min(), 5.9
        )

    def test_the_end_of_a_footpath_stays_an_edge(self):
        self.assertEqual(
            bridges.rims(self.Q, self.V, [(60.0, 0.0, 1.0, 0.0, 7.0, "footway")]).round().tolist(), [1, 1, 10, 1, 1]
        )


class Apron(unittest.TestCase):
    D = {
        "rings": [[[0, -8, 9], [30, -8, 9], [30, 8, 9], [0, 8, 9], [0, -8, 9]]],
        "ends": [[30.0, 0.0, 1.0, 0.0, 1.0, "secondary"]],
    }

    def test_a_ramp_runs_from_the_deck_down_into_the_street(self):
        rows = np.array(bridges.aprons(self.D, lambda p: np.full(len(p), 8.9)))
        self.assertTrue((rows[:, 0] == 30).all())
        self.assertTrue((rows[:, 2] == 9).all())
        self.assertTrue(np.allclose(rows[:, 6], 8.86))
        self.assertGreaterEqual(rows[:, 1].max() - rows[:, 1].min(), 13)

    def test_a_deck_that_ends_high_in_the_air_gets_none(self):
        self.assertEqual(bridges.aprons(self.D, lambda p: np.full(len(p), 7.0)), [])


class Carriage(unittest.TestCase):
    def test_a_short_piece_that_runs_on_gets_its_carriageway(self):
        t = {"highway": "secondary"}
        q = shapely.box(0, -6, 64, 6)
        got = bridges.carriage(
            q, [(shapely.LineString([(0, 0), (60, 0)]), t)], [{"on": (shapely.LineString([(60, 0), (64, 0)]), t)}]
        )
        self.assertEqual([round(s.length) for s, _ in got], [60, 4])

    def test_a_street_that_only_touches_the_edge_gets_none(self):
        self.assertEqual(
            bridges.carriage(
                shapely.box(0, -6, 60, 6), [(shapely.LineString([(58, 9), (63, 2)]), {"highway": "secondary"})], []
            ),
            [],
        )


class Joined(unittest.TestCase):
    def test_a_street_cut_into_short_lines_counts_as_one(self):
        got = list(
            bridges.joined(
                [
                    (
                        shapely.LineString([(k * 40, 0), (k * 40 + 40, 0)]),
                        {"highway": "secondary", "name": "West" if k < 2 else "East"},
                    )
                    for k in range(3)
                ]
            )
        )
        self.assertEqual([round(l.length) for l, _ in got], [120])

    def test_two_carriageways_stay_two(self):
        t = {"highway": "motorway", "name": "H"}
        self.assertEqual(len(list(bridges.joined([(shapely.LineString([(0, y), (90, y)]), t) for y in (0, 12)]))), 2)


class Mouth(unittest.TestCase):
    def test_two_lines_that_start_at_one_point_are_not_each_others_continuation(self):
        a, b, c = [shapely.LineString(v) for v in ([(0, 0), (0, 40)], [(0, 0), (2, 40)], [(0, 0), (0, -40)])]
        self.assertFalse(bridges.ahead(a, 0, b, 0))
        self.assertTrue(bridges.ahead(a, 0, c, 0))
        self.assertTrue(bridges.ahead(c, 0, a, 0))

    def test_the_part_that_runs_on_is_as_wide_as_the_deck(self):
        q = shapely.box(0, -10, 60, 8)
        m = {
            "line": np.array([[55.0, 0], [80, 0]]),
            "half": 4.0,
            "sides": bridges.sides(q, np.array([[58.0, 0], [55, 0]]), np.array([1.0, 0]), 4.0),
        }
        self.assertEqual([round(v) for v in m["sides"]], [8, 10])
        self.assertEqual([round(v) for v in bridges.strip(m).bounds], [55, -10, 80, 8])

    def test_a_very_wide_square_does_not_run_on_whole(self):
        self.assertEqual(
            max(bridges.sides(shapely.box(0, -50, 60, 50), np.array([[58.0, 0]]), np.array([1.0, 0]), 4.0)), 10
        )


class Ridden(unittest.TestCase):
    DECK = {
        "rings": [[[0, -6], [60, -6], [60, 6], [0, 6], [0, -6]]],
        "roads": [{"line": [[0, 0, 9], [60, 0, 9]], "lanes": 2, "wide": 11}],
    }

    def way(self, *p):
        return [0, 1, 1, 1, 3.0, 50, 2, 0, 1, *[v for q in p for v in q]]

    def test_a_street_the_deck_runs_on_over_is_on_the_deck(self):
        self.assertEqual(bridges.boarded([self.way((40, 1), (120, 1))], [self.DECK])[0][7], 1)

    def test_a_bike_lane_at_the_side_of_the_deck_is_on_the_deck(self):
        self.assertEqual(bridges.boarded([self.way((40, 5), (120, 5))], [self.DECK])[0][7], 1)

    def test_a_street_that_passes_under_stays_on_the_ground(self):
        self.assertEqual(
            [
                w[7]
                for w in bridges.boarded([self.way((30, -50), (30, 50)), self.way((10, -50), (50, 50))], [self.DECK])
            ],
            [0, 0],
        )

    def test_a_street_under_many_lanes_side_by_side_stays_on_the_ground(self):
        wide = {
            "rings": [[[0, -20], [60, -20], [60, 20], [0, 20], [0, -20]]],
            "roads": [{"line": [[0, y, 9], [60, y, 9]], "lanes": 1, "wide": 4} for y in range(-15, 16, 3)],
        }
        self.assertEqual(bridges.boarded([self.way((30, -50), (34, 50))], [wide])[0][7], 0)

    def test_a_street_far_from_the_deck_stays_as_it_is(self):
        w = self.way((0, 40), (60, 40))
        self.assertEqual(bridges.boarded([w], [self.DECK]), [w])

    def test_a_street_that_also_passes_under_another_deck_stays_on_the_ground(self):
        above = {
            "rings": [[[90, -30], [100, -30], [100, 30], [90, 30], [90, -30]]],
            "roads": [{"line": [[95, -30, 16], [95, 30, 16]], "lanes": 2, "wide": 9}],
        }
        self.assertEqual(
            [bridges.boarded([self.way((40, 1), (x, 1))], [self.DECK, above])[0][7] for x in (80, 120)], [1, 0]
        )


class Missing(unittest.TestCase):
    ROAD = (shapely.LineString([(0, 0), (100, 0)]), {"highway": "motorway"})

    def missed(self, *given):
        L = [self.ROAD]
        return [
            t["highway"]
            for _, t in bridges.missed(
                L, shapely.STRtree([l for l, _ in L]), [(t, shapely.LineString(c)) for t, c in given]
            )
        ]

    def test_a_ramp_the_list_lacks_is_added(self):
        self.assertEqual(
            self.missed(({"highway": "motorway_link", "bridge": "yes"}, [(50, -40), (50, 40)])), ["motorway_link"]
        )

    def test_a_road_the_list_has_is_not_added_twice(self):
        self.assertEqual(self.missed(({"highway": "motorway"}, [(0, 0), (60, 0)])), [])

    def test_a_tunnel_and_a_path_are_left_out(self):
        self.assertEqual(
            self.missed(
                ({"highway": "primary", "tunnel": "yes"}, [(0, 9), (60, 9)]),
                ({"highway": "footway"}, [(0, 20), (60, 20)]),
            ),
            [],
        )

    def test_only_a_long_bridge_of_a_service_road_counts(self):
        self.assertEqual(
            self.missed(
                ({"highway": "service", "bridge": "yes"}, [(0, 9), (60, 9)]),
                ({"highway": "service", "bridge": "yes"}, [(0, 30), (12, 30)]),
                ({"highway": "service"}, [(0, 50), (60, 50)]),
            ),
            ["unclassified"],
        )

    def test_a_strip_half_beside_the_deck_keeps_the_height_of_the_deck(self):
        got = bridges.aboard(np.r_[np.full(60, 66.0), np.full(40, 59.2)], np.full(100, 59.0))
        self.assertEqual((len(got), got.min()), (60, 66.0))

    def test_trees_are_no_deck(self):
        r = np.random.default_rng(3)
        self.assertTrue(bridges.leafy([r.uniform(56, 63, 40) for _ in range(6)]))
        self.assertFalse(bridges.leafy([66 + r.normal(0, 0.1, 40) for _ in range(6)]))

    def test_the_deck_runs_on_over_the_trench_of_a_building_site(self):
        self.assertEqual(bridges.level_with([61, 61, 62, 63.5, 65.6, 66.2], 66.0), 4)
        self.assertIsNone(bridges.level_with([61, 61, 62], 66.0))

    def test_the_lane_line_of_the_approach_starts_where_the_bridge_stops(self):
        r = lambda *x: {"line": [[v, 0, 5.0] for v in x], "lanes": 2, "wide": 9, "way": "motorway"}
        got = bridges.through([r(0, 30, 60), r(75, 90)], lambda p: np.full(len(p), 5.0))
        whole = shapely.union_all([shapely.LineString([p[:2] for p in l["line"]]) for l in got])
        self.assertAlmostEqual(whole.length, 90)

    def test_only_a_deck_with_nothing_but_motorway_has_no_pavement(self):
        self.assertEqual(
            [
                bridges.walkless({"roads": [{"way": w} for w in k]})
                for k in (["motorway", "motorway_link"], ["motorway", "secondary"], [])
            ],
            [True, False, False],
        )


class Afoot(unittest.TestCase):
    HOUSES = shapely.union_all([shapely.box(-20, -10, 0, 10), shapely.box(30, -10, 50, 10)])

    def afoot(self, c, **t):
        return bridges.afoot({"highway": "footway", "bridge": "yes", **t}, shapely.LineString(c), self.HOUSES)

    def test_a_bridge_over_a_stream_counts(self):
        self.assertTrue(self.afoot([(0, 40), (30, 40)]))
        self.assertTrue(self.afoot([(0, 40), (30, 40)], width="3 m"))

    def test_a_link_between_houses_does_not(self):
        self.assertFalse(self.afoot([(0, 0), (30, 0)]))
        self.assertFalse(self.afoot([(0, 0), (20, 0)]))
        self.assertFalse(self.afoot([(0, 40), (30, 40)], indoor="yes"))

    def test_lock_gates_boardwalks_closed_bridges_and_models_do_not(self):
        self.assertEqual(
            [
                self.afoot([(0, 40), (30, 40)], **t)
                for t in ({"width": "0.5"}, {"bridge": "boardwalk"}, {"access": "no"}, {"name": "Pìdàban Footbridge"})
            ],
            [False] * 4,
        )

    def test_a_path_that_ends_at_the_bridge_goes_straight_on(self):
        l = bridges.straight(shapely.LineString([(0, 0), (10, 0)]), 36)
        self.assertEqual((l.length, l.coords[-1]), (36, (36, 0)))
        self.assertEqual(bridges.straight(l, 20).length, 36)


class Footend(unittest.TestCase):
    def test_a_bridge_that_ends_at_a_crossing_path_opens_there(self):
        L, Lt = bridges.world()[2:4]
        missing = []
        for b in bridges.served()["decks"]:
            q = shapely.Polygon([p[:2] for p in b["rings"][0]], [[p[:2] for p in r] for r in b["rings"][1:]])
            for k in Lt.query(q, predicate="intersects"):
                l, t = L[k]
                if not bridges.bridge(t) or t["highway"] not in bridges.FOOT:
                    continue
                for e in (0, -1):
                    p = l.coords[e][:2]
                    if q.exterior.distance(shapely.Point(p)) > 4 or not bridges.outer(k, e):
                        continue
                    if not bridges.crossed(p, k) or bridges.onward(k, e, l.length + 9).length > l.length + 4:
                        continue
                    if not any(np.hypot(m[0] - p[0], m[1] - p[1]) < 14 for m in b["ends"]):
                        missing.append((b["name"], np.round(p).tolist()))
        self.assertEqual(missing, [])


if __name__ == "__main__":
    unittest.main()
