import datetime
import json
import re
import threading
import time
import urllib.request

BASE = "https://api.weather.gc.ca/collections/"
KEEP = 600
lock = threading.Lock()
held = [0, None]


def get(u):
    return json.loads(
        urllib.request.urlopen(
            urllib.request.Request(BASE + u, headers={"User-Agent": "map-sketch/1.0"}), timeout=20
        ).read()
    )


en = lambda d, k: ((d.get(k) or {}).get("value") or {}).get("en")
CLOUD = [
    ("mainly sunny", 0.2),
    ("mainly clear", 0.2),
    ("partly", 0.45),
    ("mostly cloudy", 0.75),
    ("mainly cloudy", 0.75),
    ("sunny", 0),
    ("clear", 0),
    ("cloud", 1),
    ("overcast", 1),
]


def read(text):
    t = (text or "").lower()
    hard = 0.35 if "light" in t else 1 if "heavy" in t else 0.65
    snow = hard if re.search("snow|flurr|ice pellets", t) else 0
    rain = (
        hard
        if re.search("rain|shower|thunder", t) and not re.search("snow shower", t)
        else 0.25
        if "drizzle" in t
        else 0
    )
    mist = 1 if "fog" in t else 0.5 if re.search("mist|haze|smoke", t) else 0
    return {
        "snowing": snow,
        "rain": rain,
        "mist": mist,
        "cloud": 1 if snow or rain or mist else next((v for k, v in CLOUD if k in t), 0.4),
    }


def depth():
    now = datetime.datetime.now(datetime.UTC)
    try:
        p = get("swob-realtime/items?f=json&limit=1&clim_id-value=6105978&sortby=-date_tm-value")["features"][0][
            "properties"
        ]
        age = now - datetime.datetime.fromisoformat(p["date_tm-value"].replace("Z", "+00:00"))
        if p.get("snw_dpth") is not None and age < datetime.timedelta(hours=6):
            return max(0.0, float(p["snw_dpth"])), "gauge"
    except Exception as e:
        print("snow gauge", type(e).__name__, str(e)[:120], flush=True)
    a = datetime.date.today()
    q = f"climate-daily/items?f=json&limit=8&CLIMATE_IDENTIFIER=6105978&datetime={a - datetime.timedelta(9)}/{a}&sortby=-LOCAL_DATE&properties=LOCAL_DATE,SNOW_ON_GROUND&skipGeometry=true"
    return next(
        (
            float(f["properties"]["SNOW_ON_GROUND"])
            for f in get(q)["features"]
            if f["properties"].get("SNOW_ON_GROUND") is not None
        ),
        0.0,
    ), "daily"


def weather():
    with lock:
        if time.time() - held[0] > KEEP:
            held[0] = time.time()
            try:
                c = get("citypageweather-realtime/items/on-118?f=json&lang=en")["properties"]["currentConditions"]
                lies, by = depth()
                says = (c.get("condition") or {}).get("en")
                w = c.get("wind") or {}
                held[1] = {
                    **read(says),
                    "says": says,
                    "degrees": en(c, "temperature"),
                    "wind": en(w, "speed"),
                    "from": en(w, "bearing"),
                    "depth": lies,
                    "by": by,
                    "at": (c.get("timestamp") or {}).get("en"),
                }
            except Exception as e:
                print("weather", type(e).__name__, str(e)[:120], flush=True)
                held[0] = time.time() - KEEP + 60
        return json.dumps(held[1]).encode()


if __name__ == "__main__":
    print(weather().decode())
    [
        print(t, read(t))
        for t in (
            "Light Snow",
            "Light Rain",
            "Heavy Snow Shower",
            "Mostly Cloudy",
            "Mainly Sunny",
            "Freezing Drizzle",
            "Fog",
            "Light Snow Shower",
            None,
        )
    ]
