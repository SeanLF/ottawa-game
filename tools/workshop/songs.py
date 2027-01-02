"""Picked songs -> the game: even loudness, m4a, and the list in music.json."""

import json
import os
import pathlib
import re
import subprocess
import unicodedata
from concurrent.futures import ThreadPoolExecutor as P

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
W = str(WORKSHOP) + "/"
B = W + "bank/songs2/"
O = W + "grow/page/models/music/"
M = W + "lanes/lead/src/base/sound/music.json"
SKIP = {"Escaping Like Indiana Jones"}
KEEP = {"oldchase": ["old-time-piano-slow-car-chase"]}
rows = [r for r in json.load(open(B + "sources.json")) if r["title"] not in SKIP and os.path.exists(B + r["file"])]
had = {s["id"]: s for l in json.load(open(M)).values() for s in l}
slug = lambda s: re.sub(
    r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower().replace("'", "")
).strip("-")


def run(r):
    i = slug(r["title"])
    f = O + i + ".m4a"
    if not os.path.exists(f):
        gain = -20 - float(r["loudness_lufs"])
        subprocess.run(
            [
                "ffmpeg",
                "-n",
                "-v",
                "error",
                "-i",
                B + r["file"],
                "-vn",
                "-af",
                f"volume={gain:.1f}dB,alimiter=limit=0.9:level=false",
                "-ar",
                "44100",
                "-c:a",
                "aac",
                "-b:a",
                "112k",
                "-movflags",
                "+faststart",
                f,
            ],
            check=True,
        )
    return i


with P(5) as p:
    ids = list(p.map(run, rows))
out = {k: [] for k in ["old", "today", "solarpunk", "cyberpunk", "chase", "oldchase"]}
for r, i in zip(rows, ids):
    g = (
        "oldchase"
        if r["group"] == "chase" and ("reel" in r["title"].lower() or "galop" in r["title"].lower())
        else r["group"]
    )
    out[g].append({"id": i, "title": r["title"], "author": re.sub(r" \(rec\..*\)", "", r["artist"])})
for g, l in KEEP.items():
    out[g] += [had[i] for i in l if i in had]
json.dump(out, open(M, "w"), ensure_ascii=False)
print({k: len(v) for k, v in out.items()})
