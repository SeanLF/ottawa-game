import json
import math
import os
import pathlib
from concurrent.futures import ThreadPoolExecutor

from remotezip import RemoteZip

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
W = str(WORKSHOP) + "/"


def far(a, b, lat, lon):
    return math.hypot((a - lat) * 111200, (b - lon) * 111200 * math.cos(math.radians(lat)))


rides = json.load(open(W + "bank/rides.json"))
names = {n.rsplit("/", 1)[-1][:-4]: n for n in json.load(open(W + "meta/vol2.json"))}
jobs = []
for tag, q in (("winter", "k8vaGzRXRMG-ki6ZExsNiQ"), ("summer", "sQHwy6-3hHhokMXLSBdBnQ")):
    os.makedirs(W + tag + "/images", exist_ok=True)
    pos = []
    for f, key, lat, lon, ca, _, _ in rides[q]:
        if far(lat, lon, 45.4180, -75.6975) < 400 and key in names:
            jobs.append((names[key], f"{W}{tag}/images/{f:05d}.jpg"))
            pos.append((f"{f:05d}.jpg", lat, lon, ca))
    json.dump(pos, open(W + tag + "/pos.json", "w"))
U = "https://huggingface.co/datasets/deansmile123/msls/resolve/main/images_vol_2.zip"


def some(part):
    with RemoteZip(U, headers={"User-Agent": "map-sketch/1.0"}) as z:
        for n, out in part:
            open(out, "wb").write(z.read(n))
    return len(part)


with ThreadPoolExecutor(6) as p:
    print(sum(p.map(some, [jobs[i::6] for i in range(6)])), "of", len(jobs))
