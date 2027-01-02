import numpy as np

import check_lanes as C

WAY = [0, 1, 1, 1, 3.0, 50, 3, 0, 1, 0.0, 0.0, 40.0, 0.0]
DATA = lambda **k: {"ways": [[*WAY[:6], k.get("rank", 3), k.get("up", 0), *WAY[8:]]], "trim": [9.0, 9.0]}
STOCK = lambda x, y, **k: {
    "signals": {"poles": []},
    "kinds": [{"name": "bench", "city": 1, "solid": [[0, 0, 0.3]], **k}],
    "rows": {"0,0": [[0, x, y, 0.0, 1]]},
}


def test_a_street_has_the_middle_of_each_lane_up_to_its_ends():
    L = C.middles(DATA())
    assert sorted(float(l[0, 1]) for l in L) == [-1.5, 1.5] and L[0][0, 0] == 0


def test_a_shared_street_and_a_bridge_are_not_judged():
    assert not C.middles(DATA(rank=0)) and not C.middles(DATA(up=1))


def test_paving_over_the_middle_of_a_lane_is_found_and_paving_beside_it_is_not():
    look = lambda edge: (
        lambda p, names: (
            {"road": np.where(p[:, 1] > edge, -1.0, 1.0), "pave": np.where(p[:, 1] > edge, 1.0, -1.0)},
            np.ones(len(p), bool),
        )
    )
    L = C.middles(DATA())
    assert len(C.paved(L, look(0.0))) == 21 and not len(C.paved(L, look(3.0)))


def test_a_bench_in_a_lane_is_found_and_one_at_the_kerb_is_not():
    L = C.middles(DATA())
    assert [t[0] for t in C.standing(L, STOCK(20, 2.0))] == ["bench"] and not C.standing(L, STOCK(20, 3.4))


def test_what_belongs_in_the_road_or_to_the_other_city_is_left_out():
    L = C.middles(DATA())
    assert not C.standing(L, STOCK(20, 1.5, name="lift_gate")) and not C.standing(L, STOCK(20, 1.5, city=2))


def test_spots_beside_each_other_are_one_place():
    assert [k[0] for k in C.places(np.array([[0.0, 0.0], [2.0, 0.0], [90.0, 0.0]]))] == [2, 1]
