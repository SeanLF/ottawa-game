import contextlib
import io
import json
import math
import unittest

import indoor
import numpy as np
from shapely.geometry import MultiPolygon, Point, box
from shapely.ops import unary_union

import inside

ME = 0.42


def straight(levels, low, high):
    low, high = np.array(low, float), np.array(high, float)
    return {"levels": levels, "low": low, "high": high, "way": (high - low) / math.dist(low, high), "good": 0}


def dead_ends(ramps, halls, voids):
    """Every end of an escalator from which nobody gets to the floor, for someone 0.84 m wide."""
    with contextlib.redirect_stderr(io.StringIO()):
        ramps = inside.settled(ramps, halls, voids)
    out = []
    for r in ramps:
        for level, end, s in ((r["levels"][0], r["low"], -1), (r["levels"][1], r["high"], 1)):
            floor = halls[level].difference(
                unary_union(
                    [
                        inside.open_in(ramps, halls, voids, level),
                        *(inside.body(q) for q in ramps if level in q["levels"]),
                    ]
                )
            )
            if inside.biggest(floor.buffer(-ME)).distance(Point(end + r["way"] * s * 0.6)) > 0.2:
                out.append((r["levels"], level))
    return out


class Landings(unittest.TestCase):
    halls = {k: box(0, 0, 60, 40) for k in range(3)}

    def test_an_escalator_that_ends_in_the_middle_of_a_well_gets_a_way_to_the_floor(self):
        self.assertEqual(
            dead_ends(
                [straight([1, 2], [20, 20], [28, 20])],
                self.halls,
                {0: MultiPolygon(), 1: MultiPolygon(), 2: box(15, 10, 38, 30)},
            ),
            [],
        )

    def test_two_escalators_that_meet_in_a_well_let_him_off_between_them(self):
        well = box(10, 14, 40, 26)
        self.assertEqual(
            dead_ends(
                [straight([1, 2], [25, 20], [33, 20]), straight([0, 1], [17, 20], [25, 20])],
                self.halls,
                {0: MultiPolygon(), 1: well, 2: well},
            ),
            [],
        )

    def test_an_escalator_with_floor_at_both_ends_stays_where_it_is(self):
        with contextlib.redirect_stderr(io.StringIO()):
            got = inside.settled(
                [straight([0, 1], [20, 20], [28, 20])], self.halls, {k: MultiPolygon() for k in range(3)}
            )
        self.assertEqual(got[0]["low"].tolist(), [20, 20])

    def test_the_shopping_centre_has_no_escalator_to_nowhere(self):
        mall = json.loads(indoor.indoor())["buildings"][0]
        halls = {l["level"]: unary_union([inside.poly(p) for p in l["corridors"]]) for l in mall["levels"]}
        voids = {
            l["level"]: unary_union([inside.poly(p) for p in l["voids"]]) if l["voids"] else MultiPolygon()
            for l in mall["levels"]
        }
        self.assertEqual(
            dead_ends([inside.ramp(k, halls) for k in mall["links"] if k["type"] == "escalator"], halls, voids), []
        )


if __name__ == "__main__":
    unittest.main()
