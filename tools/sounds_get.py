import os
import sys
import time
import urllib.request

sys.path.append("/Users/sean/Developer/ottawa-workshop/bank/sounds")
from find import lic, rows

O = "/Users/sean/Developer/ottawa-workshop/bank/better-sounds/raw/"
have = "/Users/sean/Developer/ottawa-workshop/bank/sounds/raw/"
for k in sys.argv[1:]:
    s, l, i = rows[k]
    print(k, lic(i["license"]), i["uploader"], "|", i["title"])
    if os.path.exists(have + k + ".wav") or os.path.exists(O + k + ".wav"):
        continue
    r = urllib.request.Request(
        f"https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{s}/{k}.wav",
        headers={"User-Agent": "map-sketch/1.0"},
    )
    try:
        open(O + k + ".wav", "wb").write(urllib.request.urlopen(r, timeout=60).read())
    except Exception as e:
        print(k, e)
        if "429" in str(e) or "403" in str(e):
            break
    time.sleep(1.5)
