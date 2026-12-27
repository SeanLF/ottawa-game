"""Planes around the airport, asked from adsb.lol (ODbL 1.0, no key, 500 requests a day per address). Without an answer the page flies its own timetable."""

import json
import math
import threading
import time
import urllib.error
import urllib.request

from land import local

YOW = 45.32, -75.67
MILES = 33
AG = {"User-Agent": "map-sketch/1.0"}
FEED = f"https://api.adsb.lol/v2/point/{YOW[0]}/{YOW[1]}/{MILES}"
FOOT, KNOT, GEOID = 0.3048, 0.514444, 34.0
REST = 300
DAY = 86400
PACE = ((240, 15), (360, 30), (470, 60))
SMALL = {"A1"}
ROTOR = {"A7"}
PROPS = {
    "DH8A",
    "DH8B",
    "DH8C",
    "DH8D",
    "AT43",
    "AT45",
    "AT72",
    "AT75",
    "AT76",
    "SF34",
    "B190",
    "BE20",
    "B350",
    "BE9L",
    "C208",
    "PC12",
    "E120",
    "SW4",
    "JS41",
    "AT46",
    "AN26",
    "C130",
    "C30J",
}
held = {"asked": -1e9, "rest": 0.0, "day": -1, "used": 0, "planes": [], "at": 0.0}
gate = threading.Lock()


def pace(used):
    """Seconds between two questions, so that the free share lasts about four hours a day; None when it is used up."""
    return next((s for upto, s in PACE if used < upto), None)


def kind(a):
    if a.get("category") in ROTOR:
        return None
    return 1 if a.get("t") in PROPS else 2 if a.get("category") in SMALL else 0


def rise(a):
    v = a.get("geom_rate")
    v = a.get("baro_rate") if v is None else v
    return (v or 0) * FOOT / 60


def pack(answer, salt):
    """One row a plane: number, kind, east, north, height above the sea or null on the ground, speed east, speed north, climb, turn in radians a second, seconds since it was heard."""
    out = []
    for a in answer.get("ac") or []:
        k = kind(a)
        on = a.get("alt_baro") == "ground"
        if k is None or a.get("lat") is None or a.get("seen_pos") is None or a["seen_pos"] > 60:
            continue
        up = (
            None
            if on
            else a["alt_geom"] * FOOT + GEOID
            if a.get("alt_geom") is not None
            else a["alt_baro"] * FOOT
            if a.get("alt_baro") is not None
            else -1
        )
        if up == -1:
            continue
        way = a.get("track") if a.get("track") is not None else a.get("true_heading")
        t = math.radians(way or 0)
        lat, lon = a["lat"], a["lon"]
        (x, y), (p, q) = local(
            [(lon, lat), (lon + 0.01 * math.sin(t) / math.cos(math.radians(lat)), lat + 0.01 * math.cos(t))]
        )
        n = math.hypot(p - x, q - y)
        v = (a.get("gs") or 0) * KNOT
        out.append(
            [
                hash((salt, a.get("hex"))) % 1_000_000_007,
                k,
                round(x, 1),
                round(y, 1),
                None if up is None else round(up, 1),
                round((p - x) / n * v, 2),
                round((q - y) / n * v, 2),
                round(rise(a), 2),
                round(-math.radians(a.get("track_rate") or 0), 4),
                round(a["seen_pos"], 1),
            ]
        )
    return out


def ask():
    with urllib.request.urlopen(urllib.request.Request(FEED, headers=AG), timeout=8) as r:
        return json.loads(r.read(2_000_000))


def planes(ask=ask, clock=time.time):
    with gate:
        now = clock()
        day = int(now // DAY)
        if day != held["day"]:
            held.update(day=day, used=0)
        wait = pace(held["used"])
        if wait and now >= held["rest"] and now - held["asked"] >= wait:
            held.update(asked=now, used=held["used"] + 1)
            try:
                held.update(planes=pack(ask(), day), at=now)
            except urllib.error.HTTPError as e:
                again = e.headers.get("Retry-After", "") if e.headers else ""
                held["rest"] = now + max(REST, int(again) if e.code == 429 and again.isdigit() else 0)
                print("no planes", e.code, flush=True)
            except (OSError, ValueError, KeyError, TypeError) as e:
                held["rest"] = now + 60
                print("no planes", repr(e)[:160], flush=True)
        live = wait is not None and now - held["at"] < 90
        return json.dumps(
            {
                "now": round(now, 1),
                "at": round(held["at"], 1),
                "live": live,
                "next": wait or REST,
                "planes": held["planes"] if live else [],
            },
            separators=(",", ":"),
        ).encode()
