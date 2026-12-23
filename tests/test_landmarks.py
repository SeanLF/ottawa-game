import json
import re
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
ROADS = {"primary", "secondary", "tertiary", "residential", "pedestrian", "living_street", "unclassified"}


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


def streets():
    metre = np.cos(np.radians(45.42)) * 111320, 111132
    for source in ("roads", "local"):
        for way in json.loads((SITE.parent / "data" / f"{source}.json").read_text())["elements"]:
            if way["tags"].get("highway") in ROADS and "tunnel" not in way["tags"] and len(way["geometry"]) > 1:
                path = [((p["lon"] + 75.6990) * metre[0], (45.4248 - p["lat"]) * metre[1]) for p in way["geometry"]]
                if way["tags"].get("name"):
                    yield way["tags"]["name"], shapely.LineString(path)


def test_no_lost_building_stands_on_a_street_or_in_a_standing_one(landmarks):
    lost = [item for item in landmarks if item.get("lost")]
    standing = [footprint(item) for item in landmarks if not item.get("lost")]
    names, paths = zip(*streets(), strict=True)
    tree = shapely.STRtree(paths)
    newer = {item["name"]: set(item.get("after", ())) for item in json.loads(CURATED.read_text())["landmarks"]}
    on_streets = {
        item["name"]: {names[k] for k in tree.query(footprint(item), "intersects")} - newer[item["name"]]
        for item in lost
    }
    squeezed = [item["name"] for item in lost if min(footprint(item).distance(other) for other in standing) < 8]
    assert not {name: found for name, found in on_streets.items() if found}
    assert not squeezed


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


def test_nothing_was_built_for_cars(landmarks):
    made_for_cars = re.compile(r"parking|garage|car ?wash|gas station|dealership", re.IGNORECASE)
    assert not [m["name"] for m in landmarks if made_for_cars.search(m["name"])]
