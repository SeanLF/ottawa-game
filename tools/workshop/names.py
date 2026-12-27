import json
import sys

from remotezip import RemoteZip

v = sys.argv[1]
U = f"https://huggingface.co/datasets/deansmile123/msls/resolve/main/images_vol_{v}.zip"
with RemoteZip(U, headers={"User-Agent": "map-sketch/1.0"}) as z:
    n = [i.filename for i in z.infolist() if "/ottawa/" in i.filename]
json.dump(n, open(f"/Users/sean/Developer/ottawa-workshop/meta/vol{v}.json", "w"))
print(v, len(n), n[:1])
