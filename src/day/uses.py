"""What the houses are used for, once: visits a day per use on a grid of 64 m, from Overture's places, buildings and school grounds. Run: uv run --no-project --offline --python 3.13 --with pyarrow --with shapely --with numpy python src/day/uses.py <region folder> <new file>"""

import collections
import json
import pathlib
import sys

import numpy as np
import pyarrow.parquet as pq
import shapely

CELL = 64
USES = ["work", "home", "food", "night", "shop", "school", "sight", "stay"]
# How many people come to one such place on its good day: rough numbers, only their ratio matters.
RULES = [
    ("nightlife_venue", "night", 300),
    ("alcoholic_beverage_venue", "night", 220),
    ("music_venue", "night", 250),
    ("comedy", "night", 150),
    ("casino", "night", 300),
    ("casual_eatery", "food", 260),
    ("non_alcoholic_beverage_venue", "food", 260),
    ("restaurant", "food", 170),
    ("food_truck", "food", 80),
    ("food_and_drink", "food", 120),
    ("grocery", "shop", 700),
    ("food_and_beverage_store", "shop", 250),
    ("department_store", "shop", 1500),
    ("shopping_mall", "shop", 2500),
    ("convenience", "shop", 250),
    ("pharmacy", "shop", 300),
    ("shopping", "shop", 90),
    ("personal_or_beauty", "shop", 25),
    ("wellness", "shop", 25),
    ("bank", "shop", 150),
    ("gym", "shop", 200),
    ("library", "shop", 300),
    ("post_office", "shop", 200),
    ("college_university", "school", 300),
    ("museum", "sight", 700),
    ("theat", "night", 300),
    ("monument", "sight", 60),
    ("historic_site", "sight", 40),
    ("public_plaza", "sight", 200),
    ("art_gallery", "sight", 60),
    ("place_of_worship", "sight", 20),
    ("lodging", "stay", 120),
    ("train_station", "stay", 900),
    ("hospital", "work", 900),
    ("government_office", "work", 90),
    ("health_care", "work", 35),
    ("services_and_business", "work", 18),
    ("community_and_government", "work", 18),
]
SKIP = {"atm", "parking", "mover", "caterer", "ev_charging_station", "bridge"}


def main(region, out):
    grid = collections.defaultdict(lambda: np.zeros(len(USES)))

    def add(x, y, use, n):
        grid[(int(np.floor(x / CELL)), int(np.floor(y / CELL)))][USES.index(use)] += n

    for r in pq.read_table(
        region / "place.parquet", columns=["taxonomy", "basic_category", "confidence", "operating_status", "x0", "y0"]
    ).to_pylist():
        if (r["confidence"] or 0) < 0.6 or r["operating_status"] == "permanently_closed" or r["basic_category"] in SKIP:
            continue
        path = "/".join(((r["taxonomy"] or {}).get("hierarchy") or []) + [r["basic_category"] or ""])
        hit = next(((u, n) for k, u, n in RULES if k in path), None)
        if hit:
            add(r["x0"], r["y0"], *hit)
    T = pq.read_table(
        region / "building.parquet",
        columns=["geometry", "subtype", "class", "height", "num_floors", "x0", "y0", "x1", "y1"],
    )
    shape = shapely.from_wkb(T["geometry"].to_numpy(zero_copy_only=False))
    mid = (T["x0"].to_numpy() + T["x1"].to_numpy()) / 2, (T["y0"].to_numpy() + T["y1"].to_numpy()) / 2
    area = shapely.area(shape) * 111320 * 111320 * np.cos(np.radians(45.42))
    sub, cls, high, floors = (T[k].to_pylist() for k in ("subtype", "class", "height", "num_floors"))
    for k in range(len(area)):
        n = floors[k] or max(1, round((high[k] or 6) / 3.4))
        room = float(area[k]) * n * 0.8
        s, c = sub[k], cls[k]
        if c in ("garage", "garages", "shed", "roof", "parking", "shelter"):
            continue
        if s == "residential":
            add(mid[0][k], mid[1][k], "home", room / 85 * 4)
        elif s == "commercial" and c != "retail" and n >= 4 or s in ("civic", "medical"):
            add(mid[0][k], mid[1][k], "work", room / 28 * 1.5)
        elif s is None and n >= 6:
            add(mid[0][k], mid[1][k], "work", room / 28 * 0.6)
            add(mid[0][k], mid[1][k], "home", room / 85 * 2)
    schools = []
    for r in pq.read_table(
        region / "land_use.parquet", columns=["subtype", "class", "names", "x0", "y0", "x1", "y1"]
    ).to_pylist():
        if r["subtype"] != "education":
            continue
        x, y = (r["x0"] + r["x1"]) / 2, (r["y0"] + r["y1"]) / 2
        name = (r["names"] or {}).get("primary") or ""
        young = r["class"] == "school" and not any(w in name.lower() for w in ("adult", "centre", "academy of"))
        if r["class"] == "school":
            add(x, y, "school", 900)
        if young:
            schools.append([name, round(x), round(y), round((r["x1"] - r["x0"]) / 2), round((r["y1"] - r["y0"]) / 2)])
    rows = []  # a cell that is not listed has homes and nothing else
    for (i, j), v in sorted(grid.items()):
        if v.sum() - v[1] >= 60:
            rows.append([i, j, *[int(float(f"{n:.2g}")) for n in v]])
    out = pathlib.Path(out)
    assert not out.exists(), f"{out} is there already: take a new name"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        json.dumps(
            {"cell": CELL, "uses": USES, "cells": rows, "schools": schools}, ensure_ascii=False, separators=(",", ":")
        )
    )
    print(len(rows), "cells", len(schools), "schools", out.stat().st_size // 1000, "KB")
    for what, x, y in (
        ("Elgin and Gilmour", 420, -560),
        ("ByWard Market", 344, 774),
        ("Sparks", -60, 20),
        ("War memorial", 10, 8),
        ("Glebe houses", 300, -1900),
    ):
        print(
            what,
            dict(
                zip(
                    USES,
                    sum(
                        (grid[(int(x // CELL) + a, int(y // CELL) + b)] for a in (-1, 0, 1) for b in (-1, 0, 1)),
                        np.zeros(len(USES)),
                    )
                    .round()
                    .astype(int)
                    .tolist(),
                )
            ),
        )


main(pathlib.Path(sys.argv[1]), sys.argv[2])
