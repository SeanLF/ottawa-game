import base64

import numpy as np

import drawn


def test_the_road_is_read_where_cars_drive():
    f, ok = drawn.sample([(238, 125), (376, -474), (232, 140)], ("road",))
    assert ok.all() and (f["road"] > 0).all()


def test_parliament_lawn_is_no_road():
    f, ok = drawn.sample([(-150, 250)], ("road",))
    assert f["road"][0] < -3


def test_paving_is_never_the_road_nor_grass_nor_far_from_both():
    m = lambda road, turf, apron: float(drawn.strip(np.float32(road), np.float32(turf), np.float32(apron)))
    assert m(-1, -5, -8) > 0 and m(1, -5, 5) < 0 and m(-1, 1, 5) < 0 and m(-6, -5, -8) < 0 and m(-6, -5, 3) > 0


def test_a_crosswalk_is_as_wide_as_its_paint_and_stands_in_its_block():
    v = [5, 300, 0, 0, 2, 1000, 2000, 2000, 2000, 1, 10, 0, 0, 2, 0, 0, 500, 0]
    code = base64.b64encode(np.array(v, "<i2").tobytes()).decode()
    got = drawn.painted(code, 1, -1)
    assert len(got) == 1 and abs(got[0].area - 30) < 0.01 and got[0].bounds == (138.0, -109.5, 148.0, -106.5)
