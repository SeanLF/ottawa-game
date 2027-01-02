"""Joins a merge conflict in src/interface/app/fr.json key by key: python3 -I tools/french.py <lane folder>"""

import json
import subprocess
import sys

lane, path = sys.argv[1], "src/interface/app/fr.json"
base, ours, theirs = (
    json.loads(
        subprocess.run(["git", "-C", lane, "show", f":{n}:{path}"], capture_output=True, text=True, check=True).stdout
    )
    for n in (1, 2, 3)
)
gone = {k for k in base if k not in ours or k not in theirs}
clash = [k for k in ours if k in theirs and ours[k] != theirs[k] and base.get(k) not in (ours[k], theirs[k])]
out = {k: (theirs[k] if k in theirs and ours[k] == base.get(k) else v) for k, v in ours.items() if k not in gone}
out.update({k: v for k, v in theirs.items() if k not in out and k not in gone})
open(f"{lane}/{path}", "w").write(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
print(len(out), "texts;", "both changed:", clash)
