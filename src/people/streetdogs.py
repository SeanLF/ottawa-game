import json
import os
import pathlib
import sys

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
sys.path.insert(0, str(HERE.parents[1] / "builder"))
from sleddog import Source, coloured, grown, normals, skinned, smooth

OUT, RAW = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
CLIPS = {
    "stand": ("Idle", 12),
    "sniff": ("Idle_2_HeadLow", 12),
    "walk": ("Walk", 24),
    "run": ("Gallop", 30),
    "bite": ("Attack", 24),
    "jolt": ("Idle_HitReact_Left", 24),
    "fall": ("Death", 20),
}
ONCE, STRIDE = ("bite", "jolt", "fall"), {"walk": 2.0, "run": 3.4}
BREEDS = {
    "husky": (WORKSHOP / "lanes/people/.try/dog/husky/husky.gltf", 0.86, 1.0),
    "shiba": (WORKSHOP / "lanes/people/.try/dog/shibainu/ShibaInu.gltf", 0.62, 0.35),
}


def furred(src, at, tri, share):
    if "Tail4" in src.names:
        return grown(src, at, tri, share)
    of = lambda *w: share[:, [k for k, n in enumerate(src.names) if n.startswith(w)]].sum(1)
    hair = (
        0.05 * of("Torso", "Back", "Neck1", "Neck2")
        + 0.03 * of("Neck3")
        + 0.02 * of("Front", "BackL", "BackU", "IK", "FF")
        + 0.07 * of("Tail")
    )
    hair[of("Head", "Ear") > 0.4] = 0.004
    return at + normals(at, tri) * hair[:, None]


def toned(src, at, tri, part, share, names):
    if "Main_Light" not in names:
        return coloured(src, at, tri, part, share)
    much, many = np.zeros(len(at)), np.zeros(len(at))
    for k in range(3):
        np.add.at(much, tri[:, k], part != names.index("Main_Light"))
        np.add.at(many, tri[:, k], 1)
    coat = much / np.maximum(many, 1)
    for _ in range(2):
        near = np.zeros(len(at))
        for k in range(3):
            np.add.at(near, tri[:, k], (coat[tri[:, (k + 1) % 3]] + coat[tri[:, (k + 2) % 3]]) / 2)
        coat = 0.5 * coat + 0.5 * near / np.maximum(many, 1)
    return np.c_[np.tile([0.88, 0.84, 0.76], (len(at), 1)), np.clip(coat, 0, 1)]


def dog(name, source, tall, thick):
    src = Source(source)
    at, tri, part, share = src.mesh()
    husk = 3.194 / at[:, 1].max()
    at, src.at = at * husk, src.at * husk
    low = (at, tri, part, share)
    near = smooth(*low)
    used = [k for k in range(len(src.names)) if share[:, k].max() > 0.01]
    size, frames, acts = tall / at[:, 1].max(), [], {}
    for act, (clip, fps) in CLIPS.items():
        own = next(a for a in src.g["animations"] if a["name"] == clip)
        long = max(src.read(s["input"]).max() for s in own["samplers"])
        many = max(2, round(long * fps))
        acts[act] = [len(frames), many, fps, 0]
        for k in range(many):
            cells = src.cells(own, long * k / (many - 1 if act in ONCE else many))
            cells[:, :, 3] *= husk
            frames.append(cells)
    paw = np.where((near[0][:, 0] > 0.02) & (near[0][:, 2] > 0.9) & (near[0][:, 1] < 0.12))[0]
    for act, more in STRIDE.items():
        first, many, fps, _ = acts[act]
        reach = (
            np.ptp([skinned(near[0][paw], near[3][paw], c)[:, 2].mean() for c in frames[first : first + many]])
            * size
            * more
        )
        acts[act][3] = round(float(reach * fps / many), 3)
    nape = np.where(near[3][:, src.names.index("Neck1")] > 0.5)[0]
    neck = {}
    for act in ("stand", "sniff", "walk", "run"):
        first, many, *_ = acts[act]
        ring = np.mean([skinned(near[0][nape], near[3][nape], c) for c in frames[first : first + many]], 0)
        top = ring[ring[:, 1] > np.quantile(ring[:, 1], 0.8)].mean(0) * size
        neck[act] = [0, *(round(float(v), 3) for v in top[1:])]
    for tail, (v, t, p, s) in (("near", near), ("far", low)):
        v = v + (furred(src, v, t, s) - v) * thick
        names = [m["name"] for m in src.g["materials"]]
        shiba = "Main_Light" in names
        n, tone = normals(v, t), toned(src, v, t, p, s, names)
        eye, nose = np.isin(p, (3, 4, 5) if shiba else (3, 4)), (p == 1) & (shiba | (v[t][:, :, 2].mean(1) > 2.25))
        V, T, C, S, U, base = [v], t.copy(), [tone], [s], [n], len(v)
        for mask, colour in ((eye, None), (nose, [0.035, 0.032, 0.035])):
            if not mask.any():
                continue
            own, idx = np.unique(t[mask], return_inverse=True)
            T[mask] = idx.reshape(-1, 3) + base
            c = np.zeros((len(own), 4))
            c[:, :3] = colour or [0.03, 0.025, 0.02]
            V.append(v[own])
            C.append(c)
            S.append(s[own])
            U.append(n[own])
            base += len(own)
        v, c, s, n = np.concatenate(V), np.concatenate(C), np.concatenate(S)[:, used], np.concatenate(U)
        top = np.argsort(-s, 1)[:, :3]
        q = np.take_along_axis(s, top, 1)
        q /= q.sum(1, keepdims=True)
        ends = {
            "v": (v * size).astype("<f4"),
            "n": n.astype("<f4"),
            "c": np.round(np.clip(c, 0, 1) * 255).astype("u1"),
            "t": T.astype("<u4"),
            "b": np.c_[top, np.zeros(len(top))].astype("u1"),
            "w": np.c_[q, np.zeros(len(top))].astype("<f4"),
        }
        for end, a in ends.items():
            a.tofile(RAW / f"dog-2-{name}-{tail}.{end}")
        print(name, tail, len(v), "points", len(T), "triangles", names)
    cells = np.array(frames)[:, used]
    cells[:, :, :, 3] *= size
    (OUT / f"dog-2-{name}.pose").write_bytes(cells.astype("<f2").reshape(len(frames), -1).tobytes())
    lows = {
        a: round(float(min(skinned(near[0], near[3], c)[:, 1].min() for c in frames[f : f + n]) * size), 3)
        for a, (f, n, *_) in acts.items()
    }
    print(name, acts, "lowest", lows, "neck", neck)
    return {"id": name, "bones": len(used), "rows": len(frames), "acts": acts, "tall": tall, "neck": neck}


if __name__ == "__main__":
    if (OUT / "dogs-2.json").exists():
        raise SystemExit("dogs-2 is there already and the page may read it: choose a new name")
    RAW.mkdir(parents=True, exist_ok=True)
    (OUT / "dogs-2.json").write_text(json.dumps([dog(name, *row) for name, row in BREEDS.items()]))
