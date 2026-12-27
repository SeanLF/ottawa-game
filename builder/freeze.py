"""Writes every answer of the city as a file, so that the server needs no Python. Run it after the data has changed."""

import datetime
import hashlib
import json
import os
import sys
import time
import zoneinfo
from concurrent.futures import ProcessPoolExecutor

import land

OUT = land.HERE / "cache/city"
DAYS = int(os.environ.get("DAYS", "14"))


def put(name, data):
    f = OUT / name
    f.parent.mkdir(parents=True, exist_ok=True)
    if f.exists() and f.read_bytes() == data:
        return name, 0
    k = f.with_name(f"tmp_{f.name}")
    k.write_bytes(data)
    os.replace(k, f)
    return name, len(data)


def one(name):
    import buses
    import faces
    import serve

    t = time.time()
    if name.startswith("buses/"):
        done = put(
            f"{name}.json",
            json.dumps(buses.build(datetime.date.fromisoformat(name[6:]))[0], separators=(",", ":")).encode()
            if not (OUT / f"{name}.json").exists() or os.environ.get("AGAIN")
            else (OUT / f"{name}.json").read_bytes(),
        )
    else:
        done = put(
            f"{name}.json",
            serve.frame()
            if name == "frame"
            else faces.faces()
            if name == "faces"
            else serve.make(f"/{name}", land.HERE / f"cache/made_{name}_{serve.same()}.json"),
        )
    return *done, round(time.time() - t, 1)


if __name__ == "__main__":
    import re

    import serve

    mark = OUT / "buses/made.txt"
    made = hashlib.sha1(
        b"".join((land.HERE / f).read_bytes() for f in ("buses.py", "cache/st1_drives.json", "gtfs/gtfs.zip"))
    ).hexdigest()
    if not mark.exists() or mark.read_text() != made:
        os.environ["AGAIN"] = "1"  # other streets or another timetable: every day anew
    today = datetime.datetime.now(zoneinfo.ZoneInfo("America/Toronto")).date()
    want = sys.argv[1:] or [
        "frame",
        "faces",
        *(p[1:] for p in serve.SLOW),
        *(f"buses/{today + datetime.timedelta(d)}" for d in range(DAYS)),
    ]
    with ProcessPoolExecutor(3) as p:
        for r in p.map(one, want):
            print(*r, flush=True)
    put(
        "tiles.json",
        json.dumps({"prefix": re.search(r"cache/(t\d+)_", (land.HERE / "tile.py").read_text())[1]}).encode(),
    )
    if len(sys.argv) < 2:
        put("buses/made.txt", made.encode())
