import json, struct
from pathlib import Path
import numpy as np

SRC = Path("/Users/sean/Developer/ottawa-workshop/source/things/elk/8451f03c.glb")
KIND, WIDE = (
    {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8},
    {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4},
)
WITHERS, FRAMES = 1.64, 12
# joints as (x, y, reach) in the first shape's own units, found on the elk's rig: the lead legs differ from the trailing ones
FORE = {
    "r": {
        "shoulder": (7.0, 10.8, 1.1),
        "elbow": (5.0, 9.0, 0.9),
        "carpus": (5.0, 5.0, 0.7),
        "fetlock": (4.7, 1.9, 0.6),
        "toe": (6.0, 0.5, 0.8),
    },
    "l": {
        "shoulder": (7.0, 10.8, 1.1),
        "elbow": (6.1, 8.9, 0.9),
        "carpus": (8.1, 5.8, 0.7),
        "fetlock": (9.9, 3.0, 0.6),
        "toe": (11.0, 1.8, 0.7),
    },
}
HIND = {
    "r": {
        "hip": (-6.6, 12.3, 1.2),
        "stifle": (-6.0, 9.0, 0.9),
        "hock": (-11.5, 9.6, 0.8),
        "pastern": (-12.2, 6.1, 0.7),
        "tip": (-13.7, 5.2, 0.7),
    },
    "l": {
        "hip": (-6.6, 12.3, 1.2),
        "stifle": (-5.2, 9.0, 0.9),
        "hock": (-9.7, 6.6, 0.8),
        "pastern": (-7.2, 3.6, 0.7),
        "tip": (-8.1, 2.1, 0.7),
    },
}
TRUNK = {
    "loin": (-2.2, 13.2, 2.2),
    "croup": (-6.2, 13.4, 2.0),
    "withers": (4.4, 13.2, 2.0),
    "crest": (8.8, 15.2, 1.4),
    "poll": (12.4, 16.4, 1.2),
    "nose": (17.0, 14.2, 1.0),
    "dock": (-8.0, 14.0, 0.8),
    "brush": (-11.4, 13.6, 0.8),
    "end": (-15.0, 13.0, 0.9),
}
BONES = {
    "spine": ("loin", "withers", None),
    "pelvis": ("loin", "croup", "spine"),
    "neck": ("withers", "crest", "spine"),
    "crest": ("crest", "poll", "neck"),
    "head": ("poll", "nose", "crest"),
    "tail": ("dock", "brush", "pelvis"),
    "brush": ("brush", "end", "tail"),
}
for s in "rl":
    BONES |= {
        f"arm_{s}": (f"shoulder_{s}", f"elbow_{s}", "spine"),
        f"fore_{s}": (f"elbow_{s}", f"carpus_{s}", f"arm_{s}"),
        f"shin_{s}": (f"carpus_{s}", f"fetlock_{s}", f"fore_{s}"),
        f"hoof_{s}": (f"fetlock_{s}", f"toe_{s}", f"shin_{s}"),
    }
    BONES |= {
        f"thigh_{s}": (f"hip_{s}", f"stifle_{s}", "pelvis"),
        f"gaskin_{s}": (f"stifle_{s}", f"hock_{s}", f"thigh_{s}"),
        f"shank_{s}": (f"hock_{s}", f"pastern_{s}", f"gaskin_{s}"),
        f"heel_{s}": (f"pastern_{s}", f"tip_{s}", f"shank_{s}"),
    }
NAMES = list(BONES)
AT = {n: k for k, n in enumerate(NAMES)}
UP = [AT[BONES[n][2]] if BONES[n][2] else -1 for n in NAMES]


def source():
    b = SRC.read_bytes()
    n = struct.unpack("<I", b[12:16])[0]
    g, raw = json.loads(b[20 : 20 + n]), b[28 + n :]

    def read(view, at, kind, count, width):
        v = g["bufferViews"][view]
        t = KIND[kind]
        o, s = v.get("byteOffset", 0) + at, v.get("byteStride") or width * t().itemsize
        return np.stack([np.ndarray((count,), t, raw, o + k * t().itemsize, (s,)) for k in range(width)], 1)

    def acc(i):
        a = g["accessors"][i]
        w = WIDE[a["type"]]
        out = (
            read(a["bufferView"], a.get("byteOffset", 0), a["componentType"], a["count"], w).copy()
            if "bufferView" in a
            else np.zeros((a["count"], w), KIND[a["componentType"]])
        )
        if "sparse" in a:
            q = a["sparse"]
            out[
                read(
                    q["indices"]["bufferView"],
                    q["indices"].get("byteOffset", 0),
                    q["indices"]["componentType"],
                    q["count"],
                    1,
                )[:, 0]
            ] = read(q["values"]["bufferView"], q["values"].get("byteOffset", 0), a["componentType"], q["count"], w)
        return out

    p = next(m["primitives"][0] for m in g["meshes"] if m["primitives"][0].get("targets"))
    base = acc(p["attributes"]["POSITION"]).astype(float)
    moves = [acc(t["POSITION"]) for t in p["targets"]]
    v = g["bufferViews"][g["images"][0]["bufferView"]]
    skin = raw[v.get("byteOffset", 0) : v.get("byteOffset", 0) + v["byteLength"]]
    return (
        np.stack([base, *(base + m for m in moves[: FRAMES - 1])]),
        acc(p["indices"]).reshape(-1, 3).astype(int),
        acc(p["attributes"]["TEXCOORD_0"]).astype(float),
        skin,
    )


def rigid(a, b, w):
    w = w / w.sum()
    ca, cb = w @ a, w @ b
    u, _, vt = np.linalg.svd(((a - ca) * w[:, None]).T @ (b - cb))
    d = np.diag([1, 1, np.sign(np.linalg.det(vt.T @ u.T))])
    r = vt.T @ d @ u.T
    return r, cb - r @ ca


def fitted(shapes, joints, rounds=9):
    """Skinning decomposition: rigid bones to the points they hold, then at most three weights a point, and again."""
    from scipy.optimize import nnls
    from scipy.sparse import coo_matrix, diags

    rest = shapes[0]
    n = len(rest)
    mid = np.median(rest[:, 2])
    far = np.full((n, len(NAMES)), 1e3)
    for k, name in enumerate(NAMES):
        a, b, _ = BONES[name]
        p, q = joints[a], joints[b]
        d = q - p
        t = np.clip((rest - p) @ d / (d @ d), 0, 1)
        far[:, k] = np.linalg.norm(rest - p - t[:, None] * d, axis=1)
        if name[-2:] in ("_r", "_l"):
            far[(rest[:, 2] - mid) * (1 if name.endswith("_r") else -1) < -0.12, k] += 50
        else:
            far[:, k] -= 0.9 if name in ("spine", "pelvis", "neck") else 0
    near = np.argsort(far, 1)[:, :6]
    W = np.zeros((n, len(NAMES)))
    W[np.arange(n), near[:, 0]] = 1
    for step in range(rounds):
        R, T = np.zeros((FRAMES, len(NAMES), 3, 3)), np.zeros((FRAMES, len(NAMES), 3))
        for k in range(len(NAMES)):
            w = np.maximum(W[:, k] - 0.25, 0) ** 2
            if (w > 0).sum() < 8:
                w = (far[:, k] < np.sort(far[:, k])[20]).astype(float)
            for f in range(FRAMES):
                R[f, k], T[f, k] = rigid(rest, shapes[f], w)
        moved = np.einsum("fkij,vj->fvki", R, rest) + T[:, None]
        for v in range(n):
            c = near[v]
            A = moved[:, v, c].transpose(0, 2, 1).reshape(-1, len(c))
            y = shapes[:, v].reshape(-1)
            keep = np.arange(len(c))
            bias = 0.02 * np.maximum(far[v, c], 0)
            for _ in range(2):
                x, _ = nnls(
                    np.r_[A[:, keep], np.full((1, len(keep)), 40.0), np.diag(bias[keep])],
                    np.r_[y, 40.0, np.zeros(len(keep))],
                )
                keep = keep[np.argsort(-x)[:3]] if len(keep) > 3 else keep
            W[v] = 0
            W[v, c[keep]] = x / max(x.sum(), 1e-9)
    return W, R, T


def pivots(R, T, joints):
    """Where two bones stay together over the whole gallop; the picked spot pulls a little where they hardly turn."""
    out = {}
    for name in NAMES:
        a, _, up = BONES[name]
        if not up:
            out[name] = joints[a]
            continue
        i, j = AT[name], AT[up]
        A = np.concatenate([*(R[:, i] - R[:, j]), np.eye(3) * 0.8])
        y = np.concatenate([*(T[:, j] - T[:, i]), joints[a] * 0.8])
        out[name] = np.linalg.lstsq(A, y, rcond=None)[0]
    return out


def rig():
    shapes, tri, uv, skin = source()
    low = shapes[..., 1].min()
    shapes[..., 1] -= low
    rest = shapes[0]
    mid = np.median(rest[np.abs(rest[:, 0]) < 4, 2])
    shapes[..., 2] -= mid
    joints = {}
    for s, sign in (("r", 1), ("l", -1)):
        for n, (x, y, r) in {**FORE[s], **HIND[s]}.items():
            p = shapes[0]
            ok = (np.hypot(p[:, 0] - x, p[:, 1] - y) < r) & (p[:, 2] * sign > 0.15)
            joints[f"{n}_{s}"] = np.r_[x, y, p[ok, 2].mean() if ok.any() else 1.2 * sign]
    for n, (x, y, r) in TRUNK.items():
        joints[n] = np.r_[x, y, 0.0]
    W, R, T = fitted(shapes, joints)
    C = pivots(R, T, joints)
    err = np.linalg.norm(
        np.einsum("fkij,vj,vk->fvi", R, shapes[0], W) + np.einsum("fki,vk->fvi", T, W) - shapes, axis=2
    )
    k = WITHERS / 14.6
    ends = {n: joints[BONES[n][1]] for n in NAMES}
    print(
        "fit in cm: mean",
        round(err.mean() * k * 100, 2),
        "p99",
        round(np.percentile(err, 99) * k * 100, 2),
        "worst",
        round(err.max() * k * 100, 1),
        "| points a bone",
        {n: int((W[:, i] > 0.5).sum()) for n, i in AT.items()},
    )
    return dict(
        shapes=shapes * k,
        tri=tri,
        uv=uv,
        skin=skin,
        weights=W,
        turn=R,
        move=T * k,
        pivot={n: c * k for n, c in C.items()},
        picked={n: j * k for n, j in joints.items()},
        ends={n: e * k for n, e in ends.items()},
    )


if __name__ == "__main__":
    import pickle, sys

    r = rig()
    pickle.dump(r, open(sys.argv[1], "wb"))
    for n in NAMES:
        print(
            f"{n:9}",
            "pivot",
            np.round(r["pivot"][n], 3),
            "picked",
            np.round(r["picked"][BONES[n][0]], 3),
            "swing",
            np.round(np.degrees(np.unwrap(np.arctan2(r["turn"][:, AT[n], 1, 0], r["turn"][:, AT[n], 0, 0]))), 0)
            .astype(int)
            .tolist(),
        )
