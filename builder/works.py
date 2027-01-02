import datetime
import json
import re
import threading
import time
import urllib.request
import zoneinfo

import numpy as np

from land import AG, local

FEED = "https://traffic.ottawa.ca/map/service/events?accept-language=en&version=v2&format=geojson"
EVERY = 300
REACH = 3300
HERE_TIME = zoneinfo.ZoneInfo("America/Toronto")
CREDIT = "Contains information licensed under the Open Government Licence – City of Ottawa."
KIND = {"CONSTRUCTION": "construction", "SPECIAL_EVENT": "event", "INCIDENT": "incident"}
WAY = {"N/B": "northbound", "S/B": "southbound", "E/B": "eastbound", "W/B": "westbound"}
SMALL = {
    "at",
    "and",
    "between",
    "to",
    "from",
    "of",
    "dead",
    "end",
    "northbound",
    "southbound",
    "eastbound",
    "westbound",
}
seen = {"asked": -1e9, "works": []}
gate = threading.Lock()


def on(schedule, now):
    if not schedule:
        return True
    return any(
        datetime.datetime.fromisoformat(s["startDateTime"]) <= now <= datetime.datetime.fromisoformat(s["endDateTime"])
        for s in schedule
    )


def until(schedule, now):
    ends = [
        datetime.datetime.fromisoformat(s["endDateTime"])
        for s in schedule or []
        if datetime.datetime.fromisoformat(s["startDateTime"]) <= now
    ]
    return max(ends).date().isoformat() if ends else None


def title(s):
    s = re.sub(r"\[[^\]]*\]|\([^)]*\)", "", s).replace(" - ", " ")
    s = " ".join(WAY.get(w, w) for w in s.split())
    return " ".join(
        w.lower() if w.lower() in SMALL else w.capitalize() if len(w) > 2 and w.isupper() else w for w in s.split()
    )


def lines(g):
    c = (g or {}).get("coordinates")
    if not c:
        return []
    return (
        [[c]]
        if g["type"] == "Point"
        else [c]
        if g["type"] == "LineString"
        else c
        if g["type"] == "MultiLineString"
        else []
    )


def pack(features, now):
    out = []
    for f in features:
        p = f["properties"]
        if (
            p.get("status") != "ACTIVE"
            or p.get("closureType") not in ("LANES_CLOSED", "ROAD_CLOSED")
            or p.get("eventType") not in KIND
            or not on(p.get("schedule"), now)
        ):
            continue
        runs = [np.array(local(np.array(l, float))).round(1) for l in lines(f.get("geometry"))]
        runs = [r for r in runs if np.hypot(*r.T).min() < REACH]
        if runs:
            out.append(
                {
                    "id": int(p["id"]),
                    "kind": KIND[p["eventType"]],
                    "closed": p["closureType"] == "ROAD_CLOSED",
                    "both": p.get("closureFlow") != "FROM",
                    "title": title(p.get("headline") or p.get("mainStreet") or ""),
                    "until": until(p.get("schedule"), now),
                    "lines": [r.ravel().tolist() for r in runs],
                }
            )
    return out


def works():
    with gate:
        if time.monotonic() - seen["asked"] >= EVERY:
            seen["asked"] = time.monotonic()
            try:
                with urllib.request.urlopen(urllib.request.Request(FEED, headers=AG), timeout=12) as r:
                    seen["works"] = pack(
                        json.loads(r.read(3_000_000))["features"], datetime.datetime.now(HERE_TIME).replace(tzinfo=None)
                    )
            except (OSError, ValueError, KeyError, TypeError) as e:
                print("no roadworks", repr(e)[:160], flush=True)
        return json.dumps(
            {"credit": CREDIT, "works": seen["works"]}, ensure_ascii=False, separators=(",", ":")
        ).encode()


if __name__ == "__main__":
    import sys

    d = json.load(open(sys.argv[1]))["features"]
    n = datetime.datetime.now(HERE_TIME).replace(tzinfo=None)
    for w in pack(d, n):
        print({k: v for k, v in w.items() if k != "lines"}, [len(l) // 2 for l in w["lines"]])
