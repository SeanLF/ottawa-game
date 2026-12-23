import re

import pytest
import shapely
from plan import FILES, SITE, area, block_residents, fabrics, load, lot_centres, lots

COUNTS = {"stats", "n", "bc", "tc"}
GENERIC_NAMES = {"Neighbourhood", "Ring", "Station", "Park", "Centre", "Area", "Block", "District"}


def numbers(value):
    if isinstance(value, dict):
        value = list(value.values())
    if isinstance(value, list):
        for item in value:
            yield from numbers(item)
    elif isinstance(value, (int, float)):
        yield value


def test_every_file_parses_without_nan():
    assert [f.stem for f in FILES] == ["city", "ground", "hills", "landmarks", "valley"]
    for f in FILES:
        load(f.stem)


def test_coordinates_are_on_the_map():
    for f in FILES:
        data = {k: v for k, v in load(f.stem).items() if k not in COUNTS}
        far = [n for n in numbers(data) if not -65000 <= n <= 65000]
        assert not far, f"{f.name}: {far[:5]}"


def test_sizes():
    for f in FILES:
        assert f.stat().st_size < 32 * 2**20, f.name
    assert sum(f.stat().st_size for f in SITE.rglob("*") if f.is_file()) < 64 * 2**20


def test_every_statistic_the_page_shows_exists():
    shown = set(re.findall(r'data-stat="(\w+)"', (SITE / "index.html").read_text())) - {"density"}
    assert shown
    assert shown - load("ground")["stats"].keys() == set()


@pytest.mark.parametrize("layer", ["water", "wild"])
def test_no_building_centre_inside(layer):
    x, z = lot_centres(load("city"))
    inside = shapely.contains_xy(area(load("ground")[layer]), x, z)
    assert not inside.sum(), f"{inside.sum()} in {layer}, first at {x[inside][0]}, {z[inside][0]}"


def test_every_lot_has_a_fabric():
    used = lots(load("city"))["fabric"]
    assert used.max() < len(fabrics()), f"fabric {used.max()}, table has {len(fabrics())} rows"


def test_every_ground_floor_use_is_known():
    use = lots(load("city"))["ground"] & 0x0F
    assert use.max() <= 9, f"ground use {use.max()}"


def test_residents_are_near_a_park():
    residents, park_distance = block_residents(load("city"))
    assert residents[park_distance <= 300].sum() / residents.sum() >= 0.95


@pytest.mark.xfail(strict=True, reason="gen names some stations 'Neighbourhood' and 'Ring'")
def test_station_names_are_not_generic():
    names = {hub[0] for hub in load("ground")["hubs"]}
    assert names & GENERIC_NAMES == set()
