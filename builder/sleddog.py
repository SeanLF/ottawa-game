import base64, json, pathlib, sys
import numpy as np
import trimesh
from folk import matrix, PAGE

NAME, SOURCE, OUT = (
    "sled-dog",
    pathlib.Path(__file__).parents[1] / "lanes/people/.try/dog/husky/husky.gltf",
    pathlib.Path(__file__).parent / "folk",
)
TALL, CLIPS = (
    0.84,
    {"stand": ("Idle", 12), "sniff": ("Idle_2_HeadLow", 12), "walk": ("Walk", 24), "run": ("Gallop", 30)},
)
LIE = (48, 8)
wave = lambda p: np.sin(2 * np.pi * p)
ease = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))
turn = lambda a: np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
yaw = lambda a: np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])


class Source:
    """The maker's file: Husky from Ultimate Animated Animals by Quaternius, CC0."""

    def __init__(self, path):
        self.g = json.loads(path.read_text())
        self.raw = [base64.b64decode(b["uri"].split(",", 1)[1]) for b in self.g["buffers"]]
        self.nodes = self.g["nodes"]
        skin = self.g["skins"][0]
        self.joints = skin["joints"]
        self.names = [self.nodes[n]["name"] for n in self.joints]
        self.inverse = self.read(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
        self.up = {c: k for k, n in enumerate(self.nodes) for c in n.get("children", [])}
        self.at = np.linalg.inv(self.inverse)[:, :3, 3]

    def read(self, k):
        a = self.g["accessors"][k]
        v = self.g["bufferViews"][a["bufferView"]]
        kind = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]
        n = {"SCALAR": 1, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        d = np.frombuffer(self.raw[v["buffer"]], kind, a["count"] * n, v.get("byteOffset", 0) + a.get("byteOffset", 0))
        return d.reshape(-1, n) if n > 1 else d

    def mesh(self):
        at, tri, part, share, base = [], [], [], [], 0
        for p in self.g["meshes"][0]["primitives"]:
            v = self.read(p["attributes"]["POSITION"])
            j, w = self.read(p["attributes"]["JOINTS_0"]), self.read(p["attributes"]["WEIGHTS_0"])
            d = np.zeros((len(v), len(self.joints)))
            for q in range(4):
                np.add.at(d, (np.arange(len(v)), j[:, q]), w[:, q])
            f = self.read(p["indices"]).reshape(-1, 3).astype(int)
            at.append(v)
            tri.append(f + base)
            part += [p["material"]] * len(f)
            share.append(d)
            base += len(v)
        at, tri, share = np.concatenate(at).astype(float), np.concatenate(tri), np.concatenate(share)
        _, first, same = np.unique(np.round(at, 4), axis=0, return_index=True, return_inverse=True)
        return at[first], same.reshape(-1)[tri], np.array(part), share[first]

    def cells(self, clip, t):
        """Where every joint has gone from its rest at a moment of a clip."""
        own = {}
        for c in clip["channels"]:
            s = clip["samplers"][c["sampler"]]
            T, V = self.read(s["input"]), self.read(s["output"])
            k = int(np.clip(np.searchsorted(T, t, "right") - 1, 0, len(T) - 2))
            u = np.clip((t - T[k]) / (T[k + 1] - T[k]), 0, 1)
            a, b = V[k].astype(float), V[k + 1].astype(float)
            if c["target"]["path"] == "rotation":
                b = b if a @ b >= 0 else -b
            own[c["target"]["node"], c["target"]["path"]] = a * (1 - u) + b * u
        done = {}

        def whole(n):
            if n in done:
                return done[n]
            d = self.nodes[n]
            q = own.get((n, "rotation"), np.array(d.get("rotation", [0, 0, 0, 1]), float))
            m = np.eye(4)
            m[:3, :3] = matrix(q / np.linalg.norm(q)) * own.get(
                (n, "scale"), np.array(d.get("scale", [1, 1, 1]), float)
            )
            m[:3, 3] = own.get((n, "translation"), d.get("translation", [0, 0, 0]))
            done[n] = whole(self.up[n]) @ m if n in self.up else m
            return done[n]

        return np.stack([(whole(n) @ self.inverse[k])[:3] for k, n in enumerate(self.joints)])


def smooth(at, tri, part, share):
    """Loop's subdivision with the shares of the bones as more coordinates, so skin and skeleton stay together."""
    all_ = np.c_[at, share]
    out = [
        trimesh.remesh.subdivide_loop(
            np.c_[all_[:, k : k + 3], np.zeros((len(at), max(0, 3 - all_[:, k : k + 3].shape[1])))], tri, iterations=1
        )
        for k in range(0, all_.shape[1], 3)
    ]
    v = np.concatenate([o[0] for o in out], 1)[:, : all_.shape[1]]
    return v[:, :3], out[0][1], np.repeat(part, 4), v[:, 3:]


def normals(v, t):
    n = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    out = np.zeros_like(v)
    for k in range(3):
        np.add.at(out, t[:, k], n)
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)


def grown(src, at, tri, share):
    """A winter coat: thick on neck, back and tail, thin on legs and none on the face."""
    of = lambda *w: share[:, [k for k, n in enumerate(src.names) if n.startswith(w)]].sum(1)
    n = normals(at, tri)
    tail = of("Tail")
    hair = (
        0.055 * of("Torso", "Back", "Neck1", "Neck2")
        + 0.03 * of("Neck3")
        + 0.022 * of("Front", "BackL", "BackU", "IK", "FF")
    )
    hair[of("Head", "Ear") > 0.4] = 0.004
    bush = np.array([0.03, 0.06, 0.09, 0.1, 0.09, 0.06])
    hair += sum(share[:, src.names.index(f"Tail{k + 1}")] * bush[k] for k in range(6))
    return at + n * hair[:, None]


def coloured(src, at, tri, part, share):
    """Red, green, blue and how much of the dog's own coat shows. Mask, belly, legs and the underside of the tail are pale, as on a husky."""
    of = lambda *w: share[:, [k for k, n in enumerate(src.names) if n.startswith(w)]].sum(1)
    x, y, z = np.abs(at[:, 0]), at[:, 1], at[:, 2]
    n = normals(at, tri)
    head = of("Head", "Neck3", "Ear")
    rng = np.random.default_rng(5)
    rough = rng.normal(0, 0.05, len(at))
    legs = of("Front", "BackL", "BackU", "IK", "FF")
    coat = ease(1.08, 1.42, y + rough) * (1 - ease(0.35, 0.9, -n[:, 1] + rough))
    coat = np.where(legs > 0.5, ease(0.75, 1.35, y + rough), coat)
    chest = ease(0.25, 0.7, n[:, 2] + rough) * (z > 0.9) * (1 - head)
    coat *= 1 - 0.95 * chest
    face = ease(1.86, 1.98, z + rough * 0.4 - 0.35 * np.maximum(0, y - 2.62) ** 1.0)
    stripe = ease(0.10, 0.03, x) * ease(2.6, 2.75, y)
    cheek = ease(2.62, 2.45, y + rough) * ease(1.55, 1.75, z)
    coat = np.where(head > 0.5, np.maximum(0, 1 - np.maximum(face, cheek)) + stripe * 0.75 * (z < 2.15), coat)
    tail = of("Tail")
    coat = np.where(tail > 0.5, ease(0.35, -0.35, n[:, 2] + rough), coat)
    inner = (of("Ear") > 0.6) & (n[:, 2] > 0.5) & (y > 2.82) & (y < 3.08) & (x > 0.19)
    coat = np.clip(coat, 0, 1)
    pale = np.array([0.86, 0.85, 0.82]) * (1 + rough[:, None] * 0.6)
    tone = np.clip(pale, 0, 1)
    tone[inner] = [0.72, 0.60, 0.55]
    coat[inner] = 0
    return np.c_[tone, coat]


def lying(src, p):
    """At rest on the snow with the paws ahead: hips and shoulders sink, hind legs fold under, the tail lies round the side; it looks about."""
    N, A = src.names, src.at
    sink = 1.07
    out = {n: (np.eye(3), A[k] - [0, sink, 0]) for k, n in enumerate(N)}
    tilt = turn(0.05)
    breath = 0.012 * wave(p * 3)
    for n in N:
        if n.startswith(("Torso", "Back")) and "Leg" not in n and "Shoulder" not in n:
            out[n] = (np.eye(3), A[N.index(n)] - [0, sink - breath * n.startswith("Torso"), 0])
    look = 0.55 * np.clip(1.7 * wave(p + 0.05), -1, 1)
    nod = -0.10 + 0.06 * wave(p * 2 + 0.2)
    spot, R = out["Torso3"][1], np.eye(3)
    for a, b, k, back in (
        ("Torso3", "Neck1", 0.10, 0.12),
        ("Neck1", "Neck2", 0.2, 0.10),
        ("Neck2", "Neck3", 0.3, 0.06),
        ("Neck3", "Head", 0.4, -0.16),
    ):
        spot = spot + R @ (A[N.index(b)] - A[N.index(a)])
        R = R @ yaw(look * k) @ turn(back + nod * k)
        out[b] = (R, spot)
    for n in N:
        if n.startswith("Ear"):
            out[n] = (out["Neck3"][0], out["Neck3"][1] + out["Neck3"][0] @ (A[N.index(n)] - A[N.index("Neck3")]))
    out["Head"] = (out["Head"][0], out["Neck3"][1] + out["Neck3"][0] @ (A[N.index("Head")] - A[N.index("Neck3")]))

    def limb(names, spots, side, out_):
        for n, a, b, wide in zip(names, spots, spots[1:], out_):
            i = N.index(n)
            rest = A[N.index(names[names.index(n) + 1])] - A[i] if names.index(n) + 1 < len(names) else A[i + 1] - A[i]
            angle = lambda v: np.arctan2(v[1], v[2])
            d = angle(b - a) - angle(rest)
            out[n] = (yaw(wide * side) @ turn(-d), a)

    for s, side in (("L", 1), ("R", -1)):
        hip = A[N.index(f"BackLeg.{s}")] - [0, sink, 0]
        knee = hip + [0.12 * side, -0.05, 0.54]
        hock = np.array([knee[0] + 0.02 * side, 0.17, knee[2] - 1.03])
        ankle = hock + [0, 0.02, 0.44]
        limb(
            [f"BackLeg.{s}", f"BackUpperLeg.{s}", f"BackLowerLeg.{s}", f"IKBackLeg.{s}"],
            [hip, knee, hock, ankle, ankle + [0, -0.03, 0.2]],
            side,
            (0.2, 0.05, 0.05, 0.05),
        )
        out[f"BackShoulder.{s}"] = (np.eye(3), A[N.index(f"BackShoulder.{s}")] - [0, sink, 0])
        foot = out[f"IKBackLeg.{s}"]
        flat = turn(0)
        out[f"IKBackLeg.{s}"] = (flat, ankle)
        out[f"FFB.{s}"] = (flat, ankle + A[N.index(f"FFB.{s}")] - A[N.index(f"IKBackLeg.{s}")])
        top = A[N.index(f"FrontUpperLeg.{s}")] - [0, sink, 0]
        elbow = np.array([top[0] + 0.03 * side, 0.19, top[2] - 0.26])
        wrist = np.array([elbow[0] - 0.05 * side, 0.2, elbow[2] + 0.84 + 0.07 * side])
        limb([f"FrontUpperLeg.{s}", f"FrontLowerLeg.{s}"], [top, elbow, wrist], side, (0.0, 0.0))
        out[f"FrontLowerLeg.{s}"] = (
            turn(
                -(
                    np.arctan2(*(wrist - elbow)[[1, 2]])
                    - np.arctan2(*(A[N.index(f"IKFrontLeg.{s}")] - A[N.index(f"FrontLowerLeg.{s}")])[[1, 2]])
                )
            ),
            elbow,
        )
        out[f"IKFrontLeg.{s}"] = (turn(0.35), wrist)
        out[f"FF.{s}"] = (turn(0.12), wrist + turn(0.35) @ (A[N.index(f"FF.{s}")] - A[N.index(f"IKFrontLeg.{s}")]))
    spot, R = out["Back"][1] + A[N.index("Tail1")] - A[N.index("Back")], np.eye(3)
    bends = [(0.0, 1.05), (0.25, 0.75), (0.5, 0.35), (0.5, 0.1), (0.45, 0.0), (0.4, 0.0)]
    heading = 0.0
    drop = [-0.62, -0.42, -0.12, 0.0, 0.0, 0.0]
    for k, (side, _) in enumerate(bends):
        n = f"Tail{k + 1}"
        i = N.index(n)
        nxt = A[N.index(f"Tail{k + 2}")] if k < 5 else A[i] + (A[i] - A[i - 1])
        rest = nxt - A[i]
        long = np.linalg.norm(rest)
        heading += side
        goal = np.array([np.sin(heading), 0, -np.cos(heading)]) * np.cos(drop[k]) + [0, np.sin(drop[k]), 0]
        e = rest / long
        axis = np.cross(e, goal)
        sn = np.linalg.norm(axis)
        axis /= max(sn, 1e-9)
        K = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
        R = np.eye(3) + sn * K + (1 - e @ goal) * K @ K
        spot = spot.copy()
        spot[1] = max(spot[1], 0.16)
        out[n] = (R, spot)
        spot = spot + goal * long
    return np.stack([np.c_[out[n][0], out[n][1] - out[n][0] @ A[k]] for k, n in enumerate(N)])


def skinned(v, w, cells):
    return np.einsum("vk,kij,vj->vi", w, cells[:, :, :3], v) + np.einsum("vk,ki->vi", w, cells[:, :, 3])


def main():
    src = Source(SOURCE)
    at, tri, part, share = src.mesh()
    low = (at, tri, part, share)
    near = smooth(*low)
    used = [k for k in range(len(src.names)) if share[:, k].max() > 0.01]
    size = TALL / at[:, 1].max()
    frames, acts = [], {}
    for act, (clip, fps) in CLIPS.items():
        own = next(a for a in src.g["animations"] if a["name"] == clip)
        long = max(src.read(s["input"]).max() for s in own["samplers"])
        many = max(2, round(long * fps))
        acts[act] = [len(frames), many, fps, 0]
        frames += [src.cells(own, long * k / many) for k in range(many)]
    acts["lie"] = [len(frames), *LIE, 0]
    frames += [lying(src, k / LIE[0]) for k in range(LIE[0])]
    OUT.mkdir(exist_ok=True)
    w = near[3]
    paw = np.where((near[0][:, 0] > 0.02) & (near[0][:, 2] > 0.9) & (near[0][:, 1] < 0.12))[0]
    for act in ("walk", "run"):
        f, n, fps, _ = acts[act]
        q = np.array([skinned(near[0][paw], w[paw], c)[:, 2].mean() for c in frames[f : f + n]]) * size
        acts[act][3] = round(float(np.ptp(q) * (2.0 if act == "walk" else 3.4)), 3)
    lows = {
        a: round(float(min(skinned(near[0], w, c)[:, 1].min() for c in frames[f : f + n]) * size), 3)
        for a, (f, n, *_) in acts.items()
    }
    for tail, (v, t, p, s) in (("near", near), ("far", low)):
        v = grown(src, v, t, s)
        n, tone = normals(v, t), coloured(src, v, t, p, s)
        eye, nose = np.isin(p, (3, 4)), p == 1
        if tail == "near":
            hard = [(eye, None), ((p == 1) & (v[t][:, :, 2].mean(1) > 2.25), [0.035, 0.032, 0.035])]
        else:
            hard = [(eye, None), ((p == 1) & (v[t][:, :, 2].mean(1) > 2.25), [0.035, 0.032, 0.035])]
        V, T, C, S, U = [v], t.copy(), [tone], [s], [n]
        base = len(v)
        for mask, colour in hard:
            if not mask.any():
                continue
            own, idx = np.unique(t[mask], return_inverse=True)
            T[mask] = idx.reshape(-1, 3) + base
            c = np.zeros((len(own), 4))
            q = v[own]
            if colour is None:
                for sign in (1, -1):
                    k = q[:, 0] * sign > 0
                    mid = (q[k].min(0) + q[k].max(0)) / 2
                    r = np.linalg.norm((q[k] - mid)[:, 1:], axis=1) / (np.ptp(q[k][:, 1]) / 2)
                    c[k, :3] = np.where(
                        (r < 0.35)[:, None],
                        [0.01, 0.01, 0.012],
                        np.where((r < 0.72)[:, None], [0.20, 0.36, 0.52], [0.03, 0.028, 0.03]),
                    )
            else:
                c[:, :3] = colour
            V.append(q)
            C.append(c)
            S.append(s[own])
            U.append(n[own])
            base += len(own)
        v, c, s, n = np.concatenate(V), np.concatenate(C), np.concatenate(S)[:, used], np.concatenate(U)
        top = np.argsort(-s, 1)[:, :3]
        q = np.take_along_axis(s, top, 1)
        q /= q.sum(1, keepdims=True)
        for end, a in (
            ("v", (v * size).astype("<f4")),
            ("n", n.astype("<f4")),
            ("c", np.round(np.clip(c, 0, 1) * 255).astype("u1")),
            ("t", T.astype("<u4")),
            ("b", np.c_[top, np.zeros(len(top))].astype("u1")),
            ("w", np.c_[q, np.zeros(len(top))].astype("<f4")),
        ):
            a.tofile(OUT / f"{NAME}-{tail}.{end}")
        print(tail, len(v), "points", len(T), "triangles")
    cells = np.array(frames)[:, used]
    cells[:, :, :, 3] *= size
    (PAGE / f"{NAME}.bones").write_bytes(cells.astype("<f2").reshape(len(frames), -1).tobytes())
    neck = src.at[src.names.index("Torso3")] * size
    (PAGE / f"{NAME}.json").write_text(
        json.dumps({"id": NAME, "bones": len(used), "frames": len(frames), "acts": acts, "tall": TALL})
    )
    print(acts, len(used), "bones | lowest", lows, "| shoulders", neck.round(3))


if __name__ == "__main__":
    main()
