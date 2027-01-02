import json
import shutil

import numpy as np

from folk import AX, PAGE, P, matrix, whole

HERE, WHO, NAME = __import__("pathlib").Path(__file__).parent, "Male_Adult_08", "me"
ACTS = {
    "walk": ("walk_neutral", 24),
    "run": ("run_neutral", 30),
    "stand": ("idle_neutral_01", 8),
    "look": ("idle_look_around_01", 8),
}
LONGEST, LOOPS = 9.0, ("walk", "run")
LEANS, RUSHES, MOST = 7, 3, 12


def about(axis, degrees):
    a = np.radians(degrees)
    c, s = np.cos(a), np.sin(a)
    return {
        "x": np.array([[1, 0, 0], [0, c, -s], [0, s, c]]),
        "y": np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]),
        "z": np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]),
    }[axis]


def main():
    b = json.loads((P / "bound" / f"{WHO}.json").read_text())
    names, parents = b["bones"], b["parents"]
    kept = [
        n
        for n in names
        if not any(
            w in n for w in ("thumb", "index", "middle", "ring", "pinky", "metacarpal", "twist", "eye", "jaw", "ball")
        )
        and n != "root"
    ]
    place = np.array([p[:3] for p in b["poses"]], float)
    turn = matrix([p[3:7] for p in b["poses"]])
    rr, rt = whole(parents, turn, place)
    at, hips = names.index, names.index("pelvis")
    _foot, table, acts = {}, [], {}

    def cells(r, t):
        m = r @ np.swapaxes(rr, 1, 2)
        s = t - np.einsum("bij,bj->bi", m, rt)
        m = AX @ m @ AX.T
        s = s @ AX.T / 100
        return np.concatenate([m, s[:, :, None]], 2)[[at(k) for k in kept]]

    for act, (clip, fps) in ACTS.items():
        own = HERE / "me" / f"m_{clip}.json"
        c = json.loads((own if own.exists() else P / "clips" / f"m_{clip}.json").read_text())
        loop = act in LOOPS
        n = min(c["frames"] - (1 if loop else 0), int(LONGEST * c["fps"]))
        count = max(2, round(n / c["fps"] * fps))
        poses, feet = [], []
        for f in np.linspace(0, n if loop else n - 1, count, endpoint=not loop):
            i = int(round(f)) % c["frames"]
            T, R = place.copy(), turn.copy()
            way = np.array(c["way"])
            for bone, q in c["turns"].items():
                if bone in names:
                    R[at(bone)] = matrix(q[i])
            h = np.array(c["hip"][i], float) * np.linalg.norm(place[hips]) / c["tall"]
            T[hips] = h - way * (h @ way) if loop else h
            r, t = whole(parents, R, T)
            poses.append(cells(r, t))
            feet.append(t[at("foot_l")] @ way if loop else 0)
        if loop:
            lead = int(np.argmin(feet))
            poses = poses[lead:] + poses[:lead]
        else:
            poses += poses[-2:0:-1]
        acts[act] = [
            len(table),
            len(poses),
            fps,
            round(c["speed"] * np.linalg.norm(place[hips]) / c["tall"] / 100, 3) if loop else 0,
        ]
        table += poses
    c = json.loads((P / "clips" / "m_idle_neutral_02.json").read_text())
    T, R = place.copy(), turn.copy()
    T[hips] = np.array(c["hip"][0], float) * np.linalg.norm(place[hips]) / c["tall"]
    for bone, q in c["turns"].items():
        if bone in names:
            R[at(bone)] = matrix(q[0])
    r, t = whole(parents, R, T)
    board = {"first": len(table), "leans": LEANS, "rushes": RUSHES, "most": MOST}
    table += [
        cells(*stance(names, parents, r, t, rr, rt, lean, rush))
        for rush in np.linspace(-1, 1, RUSHES)
        for lean in np.linspace(-MOST, MOST, LEANS)
    ]
    acts["ride"] = [board["first"] + LEANS * (RUSHES // 2) + LEANS // 2, 1, 8, 0]
    (PAGE / f"{NAME}.bones").write_bytes(np.array(table, "<f2").reshape(len(table), -1).tobytes())
    for tail in (".webp", "-near.glb"):
        shutil.copyfile(PAGE / f"{WHO}{tail}", PAGE / f"{NAME}{tail}")
    (PAGE / f"{NAME}.json").write_text(
        json.dumps({"id": NAME, "bones": len(kept), "frames": len(table), "acts": acts, "board": board})
    )
    print(acts, len(table), "frames", (PAGE / f"{NAME}.bones").stat().st_size)


def stance(names, parents, r, t, rr, rt, lean, rush):
    at, r, t = names.index, r.copy(), t.copy()
    under = {n: [k for k in range(len(names)) if k == at(n) or at(n) in chain(parents, k)] for n in names}

    def spin(bone, m):
        mine, pivot = under[bone], t[at(bone)].copy()
        r[mine] = m @ r[mine]
        t[mine] = (t[mine] - pivot) @ m.T + pivot

    def aim(bone, child, goal):
        a = t[at(child)] - t[at(bone)]
        a, b = a / np.linalg.norm(a), goal / np.linalg.norm(goal)
        v, c = np.cross(a, b), a @ b
        x = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        spin(bone, np.eye(3) + x + x @ x / (1 + c))

    spin("pelvis", about("y", 4 * rush) @ about("x", -7 - 0.55 * lean))
    spin("spine_01", about("y", 2 * rush) @ about("x", -5 - 0.35 * lean))
    for bone, yaw in (("spine_02", 7), ("spine_03", 7), ("spine_04", 7), ("neck_01", 14), ("head", 27)):
        spin(bone, about("z", -yaw))
    t[:, :] += np.array([4 * rush, -7 + np.tan(np.radians(lean)) * 58, 76]) - (t[at("thigh_l")] + t[at("thigh_r")]) / 2
    for side, sign in (("l", 1), ("r", -1)):
        spin(f"upperarm_{side}", about("y", -(24 + 10 * abs(lean) / MOST) * sign))
        spin(f"lowerarm_{side}", about("x", 28))
        hip, thigh, calf, foot = t[at(f"thigh_{side}")].copy(), f"thigh_{side}", f"calf_{side}", f"foot_{side}"
        ankle = np.array([25.0 * sign, -6.0, rt[at(foot)][2]])
        a, b = np.linalg.norm(rt[at(calf)] - rt[at(thigh)]), np.linalg.norm(rt[at(foot)] - rt[at(calf)])
        way = ankle - hip
        far = min(np.linalg.norm(way), (a + b) * 0.999)
        way /= np.linalg.norm(way)
        along = (a * a - b * b + far * far) / (2 * far)
        pole = np.array([0.45 * sign, 1.0, 0.1])
        pole -= way * (pole @ way)
        pole /= np.linalg.norm(pole)
        knee = hip + way * along + pole * np.sqrt(max(0, a * a - along * along))
        aim(thigh, calf, knee - hip)
        aim(calf, foot, ankle - knee)
        mine = under[foot]
        flat = about("z", -26 if side == "l" else -4)
        r[mine] = flat @ rr[mine]
        t[mine] = (rt[mine] - rt[at(foot)]) @ flat.T + t[at(foot)]
    return r, t


def chain(parents, k):
    while parents[k] >= 0:
        k = parents[k]
        yield k


if __name__ == "__main__":
    main()
