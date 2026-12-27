import json
import pathlib
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image

P = pathlib.Path("/Users/sean/Developer/ottawa-workshop/source/build/unreal/people")
OUT = pathlib.Path(__file__).parent / "folk"
PAGE = pathlib.Path(__file__).parent / "page/models/folk"
WHO = "Female_Adult_01 Female_Adult_02 Female_Adult_03 Female_Adult_05 Female_Adult_06 Female_Adult_07 Female_Adult_08 Female_Adult_09 Female_Adult_12 Female_Adult_14 Female_Adult_15 Male_Adult_01 Male_Adult_02 Male_Adult_03 Male_Adult_05 Male_Adult_06 Male_Adult_08 Male_Adult_10 Male_Adult_12 Male_Adult_15".split()
ACTS = {
    "walk": ("walk_neutral", 20),
    "stand": ("idle_neutral_01", 8),
    "talk": ("gestic_talk_relaxed_01", 10),
    "hear": ("gestic_listen_relaxed_01", 8),
    "phone": ("cell_phone_textmessage", 8),
    "sit": ("sit_chair_idle_relaxed_01", 8),
}
LONGEST = 9.0


def matrix(q):
    x, y, z, w = np.moveaxis(np.asarray(q, float), -1, 0)
    r = [
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
    ]
    return np.moveaxis(np.array(r), (0, 1), (-2, -1))


def whole(parents, R, T):
    r, t = np.empty_like(R), np.empty_like(T)
    for k, a in enumerate(parents):
        if a < 0:
            r[k], t[k] = R[k], T[k]
        else:
            r[k], t[k] = r[a] @ R[k], r[a] @ T[k] + t[a]
    return r, t


AX = np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0.0]])


def made(name):
    b = json.loads((P / "bound" / f"{name}.json").read_text())
    names, parents = b["bones"], b["parents"]
    sex = "f" if "Female" in name else "m"
    kept = [
        n
        for n in names
        if not any(
            w in n for w in ("thumb", "index", "middle", "ring", "pinky", "metacarpal", "twist", "eye", "jaw", "ball")
        )
        and n != "root"
    ]
    big = {}
    for k, n in enumerate(names):
        a = k
        while a >= 0 and names[a] not in kept:
            a = parents[a]
        big[k] = kept.index(names[a]) if a >= 0 else kept.index("pelvis")
    place = np.array([p[:3] for p in b["poses"]], float)
    turn = matrix([p[3:7] for p in b["poses"]])
    rr, rt = whole(parents, turn, place)
    hips = names.index("pelvis")
    rows = []
    acts = {}
    for act, (clip, fps) in ACTS.items():
        c = json.loads((P / "clips" / f"{sex}_{clip}.json").read_text())
        n = min(c["frames"], int(LONGEST * c["fps"]))
        count = max(2, round(n / c["fps"] * fps))
        loop = act == "walk"
        at = np.linspace(0, n if loop else n - 1, count, endpoint=not loop)
        first = sum(map(len, rows))
        own = []
        for f in at:
            i = int(f) % c["frames"]
            T, R = place.copy(), turn.copy()
            for bone, q in c["turns"].items():
                if bone in names:
                    R[names.index(bone)] = matrix(q[i])
            h = np.array(c["hip"][i], float) * np.linalg.norm(place[hips]) / c["tall"]
            if loop:
                h = h - np.array(c["way"]) * (h @ np.array(c["way"])) + np.array(c["way"]) * 0
            T[hips] = h
            r, t = whole(parents, R, T)
            m = r @ np.swapaxes(rr, 1, 2)
            s = t - np.einsum("bij,bj->bi", m, rt)
            m = AX @ m @ AX.T
            s = s @ AX.T / 100
            own.append(np.concatenate([m, s[:, :, None]], 2)[[names.index(k) for k in kept]])
        if not loop:
            own += own[-2:0:-1]
        rows.append(own)
        acts[act] = [
            first,
            len(own),
            fps,
            round(c.get("speed", 0) * np.linalg.norm(place[hips]) / c["tall"] / 100, 3) if loop else 0,
        ]
    bones = np.array([m for own in rows for m in own], "<f2")
    sheet = Image.new("RGBA", (1536, 1024), (120, 110, 100, 255))
    v, nn, uv, tt, bi, bw = [], [], [], [], [], []
    base = 0
    for p in b["parts"]:
        kind = p["slot"].split("_", 1)[1]
        box = {"body": (0, 0, 1024, 1024), "head": (1024, 0, 512, 512), "opacity": (1024, 512, 512, 512)}.get(kind)
        if not box:
            continue
        f = next(
            (q for q in (P / f"extras/{p['slot']}_color.png", P / f"extras/{p['slot']}_color.jpg") if q.exists()), None
        )
        im = Image.open(f).convert("RGBA").resize(box[2:], Image.LANCZOS)
        if kind != "opacity":
            im.putalpha(255)
        sheet.paste(im, box[:2])
        u = np.array(p["uv"], float)
        u = u - np.floor(u.min(0) + 1e-3) if u.min() < -0.01 or u.max() > 1.01 else u
        u = np.clip(u, 0.001, 0.999)
        u = np.c_[(box[0] + u[:, 0] * box[2]) / 1536, (box[1] + u[:, 1] * box[3]) / 1024]
        w = np.array(p["weights"], float).reshape(-1, 4)
        o = np.vectorize(big.get)(np.array(p["bones"]).reshape(-1, 4))
        d = np.zeros((len(w), len(kept)))
        for k in range(4):
            np.add.at(d, (np.arange(len(w)), o[:, k]), w[:, k])
        top = np.argsort(-d, 1)[:, :3]
        tw = np.take_along_axis(d, top, 1)
        tw /= tw.sum(1, keepdims=True)
        v.append(np.array(p["v"], float) @ AX.T / 100)
        nn.append(np.array(p["n"], float) @ AX.T)
        uv.append(u)
        tt.append(np.array(p["t"]) + base)
        bi.append(top)
        bw.append(tw)
        base += len(w)
    PAGE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(exist_ok=True)
    sheet.save(PAGE / f"{name}.webp", quality=82, method=5)
    (PAGE / f"{name}.bones").write_bytes(np.concatenate([bones.reshape(len(bones), -1)]).tobytes())
    np.concatenate(v).astype("<f4").tofile(OUT / f"{name}.v")
    np.concatenate(nn).astype("<f4").tofile(OUT / f"{name}.n")
    np.concatenate(uv).astype("<f4").tofile(OUT / f"{name}.uv")
    np.concatenate(tt).astype("<u4").tofile(OUT / f"{name}.t")
    np.concatenate(bi).astype("u1").tofile(OUT / f"{name}.b")
    np.concatenate(bw).astype("<f4").tofile(OUT / f"{name}.w")
    return dict(
        id=name,
        bones=len(kept),
        frames=len(bones),
        acts=acts,
        tall=round(float(np.concatenate(v)[:, 1].max()), 2),
        points=base,
    )


if __name__ == "__main__":
    with ProcessPoolExecutor(5) as pool:
        all_ = list(pool.map(made, WHO))
    (PAGE / "index.json").write_text(json.dumps(all_))
    print(all_[0])
    print(
        len(all_),
        "people",
        round(sum(f.stat().st_size for f in PAGE.iterdir()) / 1e6, 1),
        "MB",
        {a["bones"] for a in all_},
        {a["frames"] for a in all_},
    )
