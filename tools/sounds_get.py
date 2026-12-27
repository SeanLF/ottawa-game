import os
import pathlib
import sys
import time
import urllib.request

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
sys.path.append(str(WORKSHOP / "bank/sounds"))
from find import lic, rows

O = WORKSHOP / "bank/better-sounds/raw"
have = WORKSHOP / "bank/sounds/raw"
for k in sys.argv[1:]:
    s, l, i = rows[k]
    print(k, lic(i["license"]), i["uploader"], "|", i["title"])
    if os.path.exists(have / f"{k}.wav") or os.path.exists(O / f"{k}.wav"):
        continue
    r = urllib.request.Request(
        f"https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{s}/{k}.wav",
        headers={"User-Agent": "map-sketch/1.0"},
    )
    try:
        open(O / f"{k}.wav", "wb").write(urllib.request.urlopen(r, timeout=60).read())
    except Exception as e:
        print(k, e)
        if "429" in str(e) or "403" in str(e):
            break
    time.sleep(1.5)
