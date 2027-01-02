"""Recordings of the announcer -> the game: loudness measured, a little room round the voice, m4a."""

import json
import os
import pathlib
import re
import subprocess
import sys

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
W = str(WORKSHOP) + "/"
B = W + "bank/told/"
O = W + "lanes/lead/public/sounds/"
T = W + "lanes/lead/src/base/sound/spoken-lines.json"
t = json.load(open(T))
ids = json.load(open(B + "ready.json"))
new = [i for i in ids if i not in t["clips"] or "--all" in sys.argv]
FX = "apad=pad_dur=0.35,aecho=0.9:0.6:95|210:0.22|0.12,acompressor=threshold=-22dB:ratio=3:attack=5:release=80,alimiter=limit=0.89"


def run(i):
    f = O + f"told-{i}.m4a"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            B + f"told-{i}.wav",
            "-af",
            FX,
            "-c:a",
            "aac",
            "-b:a",
            "72k",
            "-ac",
            "1",
            f,
        ],
        check=True,
    )
    x = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", f, "-af", "ebur128", "-f", "null", "-"],
        capture_output=True,
        text=True,
    ).stderr
    return i, float(re.findall(r"I:\s+(-?[\d.]+) LUFS", x)[-1])


from concurrent.futures import ThreadPoolExecutor as P

with P(6) as p:
    t["clips"].update(dict(p.map(run, new)))
json.dump(t, open(T, "w"), ensure_ascii=False, indent=1)
print(len(new), "new,", len(t["clips"]), "in all")
