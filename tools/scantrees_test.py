import numpy as np
from scantrees import MIX, canopy_patch, chosen, crowns, goes, mixed, snapped


def test_two_crowns_apart_are_two_trees_with_their_height_and_width():
    y, x = np.mgrid[0:60, 0:60] * 0.5
    chm = sum(np.where((d := np.hypot(x - cx, y - 15)) < 4, h * (1 - (d / 8) ** 2), 0) for cx, h in ((8, 12), (22, 9)))
    got = crowns(chm)
    assert len(got) == 2 and sorted(got[:, 2].round()) == [9, 12] and all(7 < w < 9 for w in got[:, 3])


def test_each_listed_tree_takes_one_crown_and_none_far_off():
    assert snapped(np.array([[0.0, 0], [1, 0], [20, 0]]), np.array([[0.9, 0], [40, 0]])) == [(1, 0)]


def test_new_trees_go_on_the_slope_first_and_not_beside_a_standing_one():
    tops = np.array([[0.0, 0], [2, 0], [30, 0], [60, 0]])
    wide = np.array([6.0, 9, 4, 8])
    slope = np.array([False, False, True, False])
    assert chosen(tops, wide, slope, [(61, 0)]) == [2, 1] and chosen(tops, wide, slope, [], most=1) == [2]


def test_a_tree_goes_only_from_bare_ground_outside_the_works():
    assert goes((0, 0), True, 5, 5, False)
    assert not any(
        (
            goes((0, 0), False, 5, 5, False),
            goes((0, 0), True, 2, 5, False),
            goes((0, 0), True, 5, 1, False),
            goes((0, 0), True, 5, 5, True),
        )
    )


def test_the_mix_is_the_same_at_the_same_place():
    assert mixed(12.5, 7) == mixed(12.5, 7) and {mixed(x * 1.7, x * 0.9) for x in range(400)} == set(MIX)


def test_far_woods_change_only_where_trees_did():
    codes = np.full((8, 8), 60, "u1")
    old = [(-40.0, -40.0, 9.0, 6.0)]
    made, cells = canopy_patch(codes, old, old + [(6.0, 6.0, 14.0, 9.0)], 48.0)
    assert cells > 0 and made[4, 4] == 200 and made[0, 0] == 60 and canopy_patch(codes, old, old, 48.0)[1] == 0
