import shapely

import offroad

ROAD = shapely.box(-50, -3, 50, 3)
NONE = shapely.Point(1e7, 1e7).buffer(0.1)
GROUND = lambda houses=(): lambda area: (ROAD, list(houses), NONE)
STOCK = lambda x, y: {
    "signals": {"poles": [[5.0, 2.0, 0]]},
    "kinds": [{"name": "bench", "city": 1, "solid": [[0, 0.5, 0.3], [0, -0.5, 0.3]]}],
    "rows": {"0,0": [[0, x, y, 0.0, 7], [0, 90.0, 9.0, 0.0, 8]]},
}


def test_a_bench_in_the_road_goes_to_the_kerb_and_the_others_stay():
    old = STOCK(20.0, 2.0)
    d, told = offroad.moved(old, [("0,0", 0)], [], GROUND())
    r = d["rows"]["0,0"]
    assert (
        r[1] == old["rows"]["0,0"][1]
        and abs(r[0][1] - 20) < 0.5
        and 3.9 < r[0][2] < 4.7
        and r[0][3:] == [0.0, 7]
        and told[0][0] == "bench"
    )


def test_a_bench_that_would_close_the_sidewalk_is_left_out():
    d, _ = offroad.moved(
        STOCK(20.0, 2.0), [("0,0", 0)], [], GROUND([shapely.box(-50, 5.3, 50, 20), shapely.box(-50, -20, 50, -5.3)])
    )
    assert [r[4] for r in d["rows"]["0,0"]] == [8]


def test_a_post_of_the_lights_is_moved_or_named_but_never_lost():
    d, _ = offroad.moved(STOCK(20.0, 9.0), [("signal", 0)], [], GROUND())
    assert d["signals"]["poles"][0][1] > 3.5
    d, told = offroad.moved(
        STOCK(20.0, 9.0), [("signal", 0)], [], lambda area: (shapely.box(-50, -50, 50, 50), [], NONE)
    )
    assert d["signals"]["poles"] == [[5.0, 2.0, 0]] and told[0][3] is None


def test_a_thing_that_crosses_the_border_of_a_block_is_listed_in_the_next_one():
    d, _ = offroad.moved(STOCK(20.0, -2.0), [("0,0", 0)], [], GROUND())
    assert [r[4] for r in d["rows"]["0,0"]] == [8] and d["rows"]["0,-1"][0][4] == 7
