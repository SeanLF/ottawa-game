import json, shutil, sys
import numpy as np
from folk import AX, P, PAGE, matrix, whole
HERE, WHO, NAME = __import__("pathlib").Path(__file__).parent, "Male_Adult_08", "me"
ACTS = {"walk": ("walk_neutral", 24), "run": ("run_neutral", 30), "stand": ("idle_neutral_01", 8), "look": ("idle_look_around_01", 8), "ride": ("idle_neutral_02", 8)}
LONGEST, LOOPS = 9.0, ("walk", "run")
CROUCH = 24

def about(axis, degrees):
    a = np.radians(degrees); c, s = np.cos(a), np.sin(a)
    return {"x": np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), "y": np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), "z": np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[axis]

def main():
    b = json.loads((P / "bound" / f"{WHO}.json").read_text()); names, parents = b["bones"], b["parents"]
    kept = [n for n in names if not any(w in n for w in ("thumb", "index", "middle", "ring", "pinky", "metacarpal", "twist", "eye", "jaw", "ball")) and n != "root"]
    place = np.array([p[:3] for p in b["poses"]], float); turn = matrix([p[3:7] for p in b["poses"]]); rr, rt = whole(parents, turn, place)
    at, hips = names.index, names.index("pelvis"); foot, table, acts = {}, [], {}
    for act, (clip, fps) in ACTS.items():
        own = HERE / "me" / f"m_{clip}.json"; c = json.loads((own if own.exists() else P / "clips" / f"m_{clip}.json").read_text())
        loop = act in LOOPS; n = min(c["frames"] - (1 if loop else 0), int(LONGEST * c["fps"])); count = max(2, round(n / c["fps"] * fps)); poses, feet = [], []
        for f in np.linspace(0, n if loop else n - 1, count, endpoint=not loop):
            i = int(round(f)) % c["frames"]; T, R = place.copy(), turn.copy(); way = np.array(c["way"])
            for bone, q in c["turns"].items():
                if bone in names: R[at(bone)] = matrix(q[i])
            h = np.array(c["hip"][i], float) * np.linalg.norm(place[hips]) / c["tall"]
            T[hips] = h - way * (h @ way) if loop else h
            r, t = whole(parents, R, T)
            if act == "ride": r, t = stance(names, parents, r, t)
            m = r @ np.swapaxes(rr, 1, 2); s = t - np.einsum("bij,bj->bi", m, rt); m = AX @ m @ AX.T; s = s @ AX.T / 100
            poses.append(np.concatenate([m, s[:, :, None]], 2)[[at(k) for k in kept]]); feet.append(t[at("foot_l")] @ way if loop else 0)
        if loop:
            lead = int(np.argmin(feet)); poses = poses[lead:] + poses[:lead]
        else: poses += poses[-2:0:-1]
        acts[act] = [len(table), len(poses), fps, round(c["speed"] * np.linalg.norm(place[hips]) / c["tall"] / 100, 3) if loop else 0]; table += poses
    (PAGE / f"{NAME}.bones").write_bytes(np.array(table, "<f2").reshape(len(table), -1).tobytes())
    for tail in (".webp", "-near.glb"): shutil.copyfile(PAGE / f"{WHO}{tail}", PAGE / f"{NAME}{tail}")
    (PAGE / f"{NAME}.json").write_text(json.dumps({"id": NAME, "bones": len(kept), "frames": len(table), "acts": acts}))
    print(acts, len(table), "frames", (PAGE / f"{NAME}.bones").stat().st_size)

def stance(names, parents, r, t):
    under = lambda top: [k for k in range(len(names)) if k == top or any(a == top for a in chain(parents, k))]
    def bend(bone, degrees, axis):
        nonlocal r, t
        k = names.index(bone); spin = about(axis, degrees); mine = under(k); pivot = t[k].copy(); r, t = r.copy(), t.copy(); r[mine] = spin @ r[mine]; t[mine] = (t[mine] - pivot) @ spin.T + pivot
    for side, sign in (("l", 1), ("r", -1)):
        bend(f"thigh_{side}", -15 * sign, "y"); bend(f"foot_{side}", 15 * sign, "y")
        bend(f"thigh_{side}", CROUCH, "x"); bend(f"calf_{side}", -2 * CROUCH, "x"); bend(f"foot_{side}", CROUCH, "x")
        bend(f"upperarm_{side}", -26 * sign, "y")
    bend("spine_01", -8, "x")
    low = min(t[names.index("foot_l")][2], t[names.index("foot_r")][2]); rest = 9.0
    t = t.copy(); t[:, 2] -= low - rest
    return r, t

def chain(parents, k):
    while parents[k] >= 0:
        k = parents[k]; yield k

if __name__ == "__main__": main()
