"""The announcers' recordings and their words -> the game: feats.json, told.json and the clips."""

import json
import os
import pathlib
import re
import subprocess
import sys

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
W = str(WORKSHOP) + "/"
B = W + "bank/told11/"
S = W + "lanes/lead/src/"
O = W + "lanes/lead/public/sounds/"
sys.path.insert(0, B + "all")
from concurrent.futures import ThreadPoolExecutor as P

from write import L, strip

NEW = {  # what is not in the list yet: group, symbol, how rare, when
    "caught-again": ("Trouble", "caught", "common", {"event": "caught", "count": 2}),
    "truck": ("Trouble", "every-ride", "common", {"event": "took", "kinds": ["truck"]}),
    "cyber-car": (
        "Trouble",
        "car",
        "common",
        {"event": "took", "kinds": ["sedan", "suv", "hatch", "van", "taxi"], "cities": ["cyberpunk"]},
    ),
    "cyber-roof": (
        "Accidents",
        "roof",
        "common",
        {"event": "fell", "kinds": ["roof"], "least": 8, "cities": ["cyberpunk"]},
    ),
    "cyber-caught": ("Trouble", "caught", "common", {"event": "caught", "cities": ["cyberpunk"]}),
    "cyber-walk": (
        "Getting around",
        "walker",
        "common",
        {"event": "rode", "kinds": ["walk"], "sum": 500, "cities": ["cyberpunk"]},
    ),
    "old-wagon": (
        "Trouble",
        "every-ride",
        "common",
        {
            "event": "took",
            "kinds": ["dray", "dray-snow", "cart", "cart-snow", "delivery", "delivery-snow"],
            "cities": ["old"],
        },
    ),
    "old-river": ("Accidents", "canal", "common", {"event": "fell", "kinds": ["canal", "river"], "cities": ["old"]}),
    "old-caught": ("Trouble", "caught", "common", {"event": "caught", "cities": ["old"]}),
    "old-tram": (
        "Trouble",
        "every-ride",
        "common",
        {"event": "took", "kinds": ["horse tram", "tram"], "cities": ["old"]},
    ),
}
p = S + "feats/feats.json"
feats = json.load(open(p))
by = {f["id"]: f for f in feats}
for i, (v, s, t, l, r) in L.items():
    if i not in by:
        g, like, rare, when = NEW[i]
        by[i] = {
            "id": i,
            "group": g,
            "symbol": by[like]["symbol"],
            "title": "",
            "line": "",
            "reward": "",
            "rare": rare,
            "when": when,
        }
        feats.append(by[i])
    by[i].update(title=t, line=strip(l), reward=strip(r))
feats.sort(key=lambda f: len(f["when"].get("cities", [1, 2, 3])) != 1)
open(p, "w").write("[\n" + ",\n".join("  " + json.dumps(f, ensure_ascii=False) for f in feats) + "\n]\n")
FX = "silenceremove=start_periods=1:start_threshold=-45dB,apad=pad_dur=0.35,aecho=0.9:0.6:95|210:0.16|0.08,acompressor=threshold=-22dB:ratio=3:attack=5:release=80,alimiter=limit=0.89"


def run(i):
    s = L[i][1]
    a = B + (s + ".mp3" if s else f"all/{i}.mp3")
    if not os.path.exists(a):
        return None
    f = O + f"said-{i}.m4a"
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", a, "-af", FX, "-c:a", "aac", "-b:a", "72k", "-ac", "1", f], check=True
    )
    x = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", f, "-af", "ebur128", "-f", "null", "-"],
        capture_output=True,
        text=True,
    ).stderr
    h, m, sec = re.findall(r"time=(\d+):(\d+):([\d.]+)", x)[-1]
    return i, float(re.findall(r"I:\s+(-?[\d.]+) LUFS", x)[-1]), round(int(m) * 60 + float(sec), 1)


with P(6) as p:
    got = [a for a in p.map(run, L) if a]
q = S + "sound/told.json"
t = json.load(open(q))
t["clips"] = {i: lu for i, lu, _ in got}
t["lasts"] = {i: s for i, _, s in got}
json.dump(t, open(q, "w"), ensure_ascii=False, indent=1)
print(len(got), "with a voice; without:", [i for i in L if i not in t["clips"]])
