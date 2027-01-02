import collections

import numpy as np
import pytest

import drawn
import place
import roadside


@pytest.fixture
def street(monkeypatch):
    monkeypatch.setattr(
        drawn, "sample", lambda p, names: ({"road": 4 - abs(np.asarray(p, float)[:, 1])}, np.ones(len(p), bool))
    )


def test_the_post_stands_on_the_right_of_the_one_who_must_stop(street):
    for way, side in ((1.0, -1), (-1.0, 1)):
        q = roadside.kerbside(np.array([0.0, 0.0]), np.array([way, 0.0]))
        assert q[1] * side > 4.3 and abs(q[0]) < 1e-9


def test_a_road_that_never_ends_gets_no_post(monkeypatch):
    monkeypatch.setattr(drawn, "sample", lambda p, names: ({"road": np.full(len(p), 3.0)}, np.ones(len(p), bool)))
    assert roadside.kerbside(np.zeros(2), np.array([1.0, 0.0])) is None


def net(one=False):
    ways = {
        n: {"id": n, "nodes": ids, "tags": {"highway": "residential", **({"oneway": "yes"} if one else {})}}
        for n, ids in {1: [10, 11, 12, 13], 2: [13, 20], 3: [13, 30]}.items()
    }
    at = {
        1: np.array([[0, 0], [30, 0], [50, 0], [60, 0]], float),
        2: np.array([[60, 0], [60, 40]], float),
        3: np.array([[60, 0], [60, -40]], float),
    }
    on = collections.defaultdict(list)
    [on[i].append((w["id"], k)) for w in ways.values() for k, i in enumerate(w["nodes"])]
    return ways, on, at


def test_without_a_direction_the_nearest_crossing_counts():
    p, d = roadside.approaches(*net(), 12, {})[0]
    assert d[0] > 0 and tuple(p) == (50, 0)


def test_a_told_direction_is_followed():
    assert roadside.approaches(*net(), 12, {"direction": "backward"})[0][1][0] < 0


def test_a_sign_on_the_crossing_itself_is_one_for_each_road_that_comes_in():
    a = roadside.approaches(*net(), 13, {})
    assert len(a) == 3
    for p, d in a:
        assert np.dot(np.array([60, 0]) - p, d) > 0


def test_nobody_comes_from_a_road_that_only_leaves():
    assert len(roadside.approaches(*net(True), 13, {})) == 1


def test_a_sign_on_the_crossing_that_does_not_say_for_whom_is_left_out():
    assert (
        roadside.approaches(*net(), 13, {"highway": "stop"}) == [(None, None)]
        and len(roadside.approaches(*net(), 13, {"highway": "stop", "stop": "all"})) == 3
    )


def test_the_same_drivers_get_one_sign_and_those_from_the_other_side_their_own():
    had = [(0.0, 0.0, 0.1)]
    assert (
        roadside.twin(had, 3.0, 2.0, 0.2)
        and not roadside.twin(had, 3.0, 2.0, 3.2)
        and not roadside.twin(had, 12.0, 0.0, 0.1)
    )


def test_a_street_lamp_and_its_pole_are_one_pole():
    rows = [["wood_pole", 0.0, 0.0], ["lamp_wood", 2.0, 1.0], ["wood_pole", 9.0, 0.0], ["bench", 9.0, 1.0]]
    assert [r[1] for r in place.lone(rows)] == [2.0, 9.0, 9.0]
