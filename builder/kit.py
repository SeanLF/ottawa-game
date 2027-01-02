import json
import sys
from importlib import import_module

import numpy as np
from mesh import Mesh

import snowcap
from land import HERE
from made import CODE, _mesh

MAKERS = ("shapes_street", "shapes_today", "shapes_more", "shapes_swing", "shapes_dream", "shapes_fence")
RAW = HERE / "out/raw"


def flat(m):
    at, up, dye, uv, tri = [], [], [], [], []
    n = 0
    mixed = bool({"own_colour", "own_cloth", "painted_wood"} & set(m.slots))
    for slot, (v, t) in Mesh().join(m).flat().items():
        c = np.clip(_mesh.linear(_mesh.BASE[slot]) * v[:, _mesh.TINT], 0, 1) ** (1 / 2.2)
        at.append(v[:, :3])
        up.append(v[:, 3:6])
        uv.append(v[:, _mesh.UV])
        dye.append(
            np.c_[
                np.round(c * 255),
                np.full(len(v), (12 if mixed and CODE.get(slot) == 1 else CODE.get(slot, 0)) * 16 + 8),
            ]
        )
        tri.append(t + n)
        n += len(v)
        if slot not in CODE:
            print("  plain slot", slot)
    return [np.concatenate(a) for a in (at, up, dye, uv, tri)]


def make(only=()):
    RAW.mkdir(parents=True, exist_ok=True)
    out = {}
    for name in MAKERS:
        for piece, make in import_module(name).pieces().items():
            if only and piece not in only:
                continue
            at, up, dye, uv, tri = snowcap.covered(piece, *flat(make()))
            f = RAW / f"{piece}.bin"
            f.write_bytes(
                at.astype("<f4").tobytes()
                + up.astype("<f4").tobytes()
                + uv.astype("<f4").tobytes()
                + dye.astype("u1").tobytes()
                + tri.astype("<u4").tobytes()
            )
            out[piece] = {
                "points": len(at),
                "triangles": len(tri),
                "low": at.min(0).round(3).tolist(),
                "high": at.max(0).round(3).tolist(),
            }
    return out


if __name__ == "__main__":
    f = RAW / "index.json"
    old = json.loads(f.read_text()) if f.exists() else {}
    new = make(sys.argv[1:])
    f.write_text(json.dumps({**old, **new} if sys.argv[1:] else new))
    for k, v in new.items():
        print(k, v)
