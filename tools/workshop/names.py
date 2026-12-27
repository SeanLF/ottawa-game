import json
import os
import pathlib
import sys

from remotezip import RemoteZip

v = sys.argv[1]
U = f"https://huggingface.co/datasets/deansmile123/msls/resolve/main/images_vol_{v}.zip"
with RemoteZip(U, headers={"User-Agent": "map-sketch/1.0"}) as z:
    n = [i.filename for i in z.infolist() if "/ottawa/" in i.filename]
WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
json.dump(n, open(WORKSHOP / f"meta/vol{v}.json", "w"))
print(v, len(n), n[:1])
