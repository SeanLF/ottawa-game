import math

import pytest
import shapely

import check_furniture
import place

LOST = pytest.mark.xfail(
    raises=FileNotFoundError,
    reason="cache/osm_furniture.json and cache/signals.json are gone; fetch_furniture.py and signals.py make them again",
)
LAMPS = [k for k in place.kinds() if k.get("family") == "lamp"]


def lit(x, y, r):
    out = []
    place.mapped(LAMPS, place.start(), out, shapely.box(x - r, y - r, x + r, y + r))
    return out


def pairs(rows):
    return [
        (a[:3], b[:3])
        for k, a in enumerate(rows)
        for b in rows[:k]
        if math.dist(a[1:3], b[1:3]) < 9.9 and not place.across(*a[1:3], *b[1:3])
    ]


@LOST
def test_elgin_has_lamps_but_no_two_side_by_side():
    rows = lit(238, 125, 60)
    assert len(rows) >= 12 and not pairs(rows)


@LOST
def test_wall_lights_under_mackenzie_king_are_no_posts_on_its_deck():
    rows = lit(490, 350, 60)
    high = [r for r in rows if r[5] is not None]
    assert 8 <= len(high) <= 22 and not pairs(rows)
    wall = [
        s.centroid.coords[0]
        for i, t, s in place.known()
        if t.get("lamp_mount") == "wall" and math.hypot(s.centroid.x - 458, s.centroid.y - 323) < 16
    ]
    assert len(wall) >= 6
    assert len([r for r in rows if math.hypot(r[1] - 458, r[2] - 323) < 16]) <= 3


def test_a_thing_keeps_room_for_every_solid_part():
    for k in place.kinds():
        for a, b, r in k["solid"]:
            assert any(math.hypot(a - x, b - y) + r <= R + 0.001 for x, y, R in place.outline(k)), k["name"]


def test_a_lamp_of_ours_needs_thirty_metres_of_dark():
    for k in LAMPS:
        if "gap" in k:
            assert k["gap"]["mapped"] == 30 and k["gap"]["own"] >= 22 and k["gap"]["pace"] >= k["gap"]["own"]


@LOST
def test_nobody_plays_beside_the_war_memorial_or_among_graves():
    at = lambda kind, x, y: [kind, x, y, 0.0, 1, None, 1.0, []]
    rows = [at("hammock", 153, 367), at("muskoka", 2908, 2903), at("seat_back", 153, 367), at("hammock", 300, 20)]
    assert place.hushed(rows) == rows[2:]


def near(name, x, y, r=20):
    out = []
    place.mapped(
        [k for k in place.kinds() if k["name"] == name], place.start(), out, shapely.box(x - r, y - r, x + r, y + r)
    )
    return out


@LOST
def test_a_shelter_whose_place_is_under_a_tree_stands_along_the_kerb_or_not_at_all():
    kinds = {k["name"]: k for k in place.kinds()}
    stood = 0
    for x, y in ((-36, 1499), (-2583, -1612), (-207, 43), (-823, -392)):
        rows = near("shelter", x, y)
        stood += len(rows)
        assert not check_furniture.trunks(rows, kinds)
        for r in rows:
            assert not place.across(x, y, *r[1:3])
    assert stood


@LOST
def test_no_lamp_stands_inside_a_gate_pier_on_parliament_hill():
    rows = lit(-133, 309, 14) + lit(-191.5, 275, 8)
    assert not place.within_others(rows)
    assert place.within_others([["lamp_town", -126.96, 313.22, 0.0, 1, None, 1.0, []]]) == {0}
