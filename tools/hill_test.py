import base64

import hill
import numpy as np
import shapely
from hill_check import fields, margins, standing


def test_only_free_works_ground_is_smoothed():
    y, x = np.mgrid[0:50, 0:50]
    flat = (85 + 0.02 * y).astype("f4")
    ground = flat.copy()
    ground[30:34, 30:34] -= 3
    ground[10:12, 10:12] += 2
    paved = np.zeros((196, 196), bool)
    paved[40:44, :] = True
    none = np.zeros_like(paved)
    works = np.zeros((50, 50), bool)
    works[5:45, 5:45] = True
    made = hill.smoothed(ground, paved, none, none, works)
    assert np.abs(made - flat)[28:36, 28:36].max() < 0.5 and np.array_equal(made[9:13], ground[9:13])


def block(drive="a", things=((10.0, 10.0, 80.0, 1, 0, 0, 0),), ground=80.0):
    text = lambda a: base64.b64encode(np.asarray(a, "<f4").tobytes()).decode()
    return {"drive": drive, "things": text(things), "ground": text(np.full((65, 65), ground)), "i": 0, "j": 0}


def test_a_changed_field_or_thing_fails():
    assert fields(block(), block()) == []
    assert fields(block(), block(drive="b")) == ["field drive"]
    assert fields(block(), block(things=((11.0, 10.0, 80.0, 1, 0, 0, 0),))) == ["things differ in more than height"]
    assert fields(block(), block(things=((10.0, 10.0, 81.0, 1, 0, 0, 0),))) == [
        "thing moved over still ground at 10,10"
    ]
    assert fields(block(), block(things=((10.0, 10.0, 81.0, 1, 0, 0, 0),), ground=81.0)) == []


def test_ground_inside_a_margin_fails():
    paved = np.array([[0.0, 0]])
    square = [shapely.box(100, 100, 110, 110)]
    assert margins(np.array([[50.0, 0]]), paved, paved, square) == []
    assert len(margins(np.array([[2.0, 0]]), paved, paved, square)) == 2
    assert margins(np.array([[120.0, 105]]), paved, paved, square) == ["1 ground nodes within 12 m of a laid outline"]


def test_a_tree_on_the_road_fails():
    at = np.array([[0.0, 0]])
    square = [shapely.box(100, 100, 110, 110)]
    assert standing(np.array([[50.0, 0]]), at, at, at, square) == []
    assert len(standing(np.array([[0.5, 0]]), at, at, at, square)) == 3
    assert standing(np.array([[112.0, 105]]), at, at, at, square) == ["1 trees within 3 m of a laid outline"]
