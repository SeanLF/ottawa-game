import json
import subprocess
from itertools import combinations

import numpy as np
import pytest
import shapely
from plan import SITE, area, load

KINDS = {"parliament", "government", "church", "museum", "theatre", "university", "college", "school"}
KINDS |= {"hotel", "market", "station", "industrial", "house", "military"}
STYLES = SITE / "js" / "render" / "landmarks" / "styles.js"
CURATED = SITE.parent / "gen" / "landmarks.json"


@pytest.fixture(scope="module")
def landmarks():
    return load("landmarks")["landmarks"]


def footprint(landmark):
    rings = [np.reshape(ring, (-1, 2)) for ring in landmark["rings"]]
    return shapely.Polygon(rings[0], rings[1:])


def exported(module, name):
    script = f"import('{module.as_uri()}').then((m) => console.log(JSON.stringify(Object.keys(m.{name}))))"
    return set(json.loads(subprocess.check_output(["node", "-e", script], text=True)))


def test_every_ring_is_valid(landmarks):
    bad = [item["name"] for item in landmarks if not footprint(item).is_valid or footprint(item).area < 40]
    assert not bad


def test_every_landmark_is_on_the_map(landmarks):
    limit = area(load("ground")["limit"]).buffer(500)
    outside = [item["name"] for item in landmarks if not limit.contains(footprint(item).centroid)]
    assert not outside


def test_no_two_landmarks_overlap(landmarks):
    shapes = [footprint(item) for item in landmarks]
    clashes = [
        (landmarks[i]["name"], landmarks[j]["name"])
        for i, j in combinations(range(len(shapes)), 2)
        if shapes[i].intersection(shapes[j]).area > 0.1 * min(shapes[i].area, shapes[j].area)
    ]
    assert not clashes


def test_years_come_with_a_source():
    curated = json.loads(CURATED.read_text())["landmarks"]
    assert not [item["name"] for item in curated if ("year" in item) != item.get("source", "").startswith("https://")]
    assert sum("year" in item for item in curated) >= 70


def test_lines_are_short():
    curated = json.loads(CURATED.read_text())["landmarks"]
    assert not [item["name"] for item in curated if not 0 < len(item["line"].split()) <= 14]


def test_every_curated_building_is_built(landmarks):
    curated = {item["name"] for item in json.loads(CURATED.read_text())["landmarks"]}
    assert not curated - {item["name"] for item in landmarks}


def test_every_kind_is_known(landmarks):
    assert not {item["kind"] for item in landmarks} - KINDS


def test_every_style_exists_in_the_renderer(landmarks):
    assert not {item["style"] for item in landmarks} - exported(STYLES, "STYLES")
