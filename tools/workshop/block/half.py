import json
import struct
import sys
import urllib.request

import numpy as np

url, out = sys.argv[1:3]
with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "map-sketch/1.0"}), timeout=60) as r:
    head = json.loads(r.read(struct.unpack("<Q", r.read(8))[0]))
    notes = head.pop("__metadata__", {})
    rows = sorted(head.items(), key=lambda q: q[1]["data_offsets"][0])
    new, at = {"__metadata__": notes}, 0
    for name, q in rows:
        long = (q["data_offsets"][1] - q["data_offsets"][0]) // (2 if q["dtype"] == "F32" else 1)
        new[name] = {
            "dtype": "F16" if q["dtype"] == "F32" else q["dtype"],
            "shape": q["shape"],
            "data_offsets": [at, at + long],
        }
        at += long
    text = json.dumps(new).encode()
    text += b" " * (-len(text) % 8)
    with open(out, "wb") as f:
        f.write(struct.pack("<Q", len(text)) + text)
        for name, q in rows:
            left, end = q["data_offsets"][1] - q["data_offsets"][0], b""
            data = bytearray()
            while len(data) < left:
                data += r.read(min(1 << 20, left - len(data))) or sys.exit("stream ended early")
            f.write(np.frombuffer(data, "<f4").astype("<f2").tobytes() if q["dtype"] == "F32" else data)
print(len(rows), "tensors,", round(at / 1e6), "MB")
