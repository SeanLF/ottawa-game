import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parents[2] / "builder"), str(HERE)]
import cv2
import numpy as np
import pycolmap
from gentle import Gentle
from rule import F, fronts, ground, level

cv2.setNumThreads(2)
calm = Gentle(25, 3)
calm.go()
home = pathlib.Path(sys.argv[1])
flat = home / "flat"
z = np.load(flat / "cams.npz")
names, R, t, K, gain = [str(n) for n in z["names"]], z["R"], z["t"], z["K"], z["gain"]
ready = [i for i, n in enumerate(names) if (flat / "depth" / f"{n[:-4]}.npz").exists()]
names, R, t, gain = [names[i] for i in ready], R[ready], t[ready], gain[ready]
print(len(names), "photos with depth", flush=True)
wide, high = z["size"]
held = set(json.loads((home / "views.json").read_text())["held"])
mid = np.array(json.loads((home / "mid.json").read_text()))
at = -np.einsum("nji,nj->ni", R, t)
r = pycolmap.Reconstruction(home / "world")
shots = {i.name: i for i in r.images.values()}
side = F[:, 1] - F[:, 0]
square = np.c_[side[:, 1], -side[:, 0]] / np.linalg.norm(side, axis=1)[:, None]
(home / "prior").mkdir(exist_ok=True)


def rays(h, w):
    k = K * [[w / wide], [h / high], [1]]
    v, u = np.mgrid[:h, :w] + 0.5
    return np.stack([(u - k[0, 2]) / k[0, 0], (v - k[1, 2]) / k[1, 1], np.ones_like(u)], -1)


D, N, W, P, C, S = [], [], [], [], [], []
for i, name in enumerate(names):
    if rest := calm.over():
        calm.pause(rest)
    f = np.load(flat / "depth" / f"{name[:-4]}.npz")
    d, sure = f["depth"].astype(np.float32), f["sure"].astype(np.float32)
    h, w = d.shape
    what = cv2.resize(
        cv2.imread(str(flat / "keep" / f"{name[:-4]}_what.png"), 0), (w, h), interpolation=cv2.INTER_NEAREST
    )
    keep = cv2.resize(cv2.imread(str(flat / "keep" / f"{name[:-4]}.png"), 0), (w, h), interpolation=cv2.INTER_NEAREST)
    X = np.array(
        [
            r.points3D[p.point3D_id].xyz
            for p in shots[name].points2D
            if p.has_point3D() and r.points3D[p.point3D_id].track.length() >= 4
        ]
    )
    c = X @ R[i].T + t[i]
    c = c[c[:, 2] > 0.5]
    u, v = (c[:, 0] / c[:, 2] * K[0, 0] + K[0, 2]) / wide * w, (c[:, 1] / c[:, 2] * K[1, 1] + K[1, 2]) / high * h
    ok = (u >= 0) & (u < w) & (v >= 0) & (v < h)
    u, v, true = u[ok].astype(int), v[ok].astype(int), c[ok, 2]
    ray = rays(h, w)
    way = ray @ R[i]
    floor, (far, which) = ground(at[i], way), fronts(at[i], way)
    road, house = np.isin(what, (0, 1)) & (keep == 1), (what == 2) & np.isfinite(far)
    close = true < 20
    under = road & (floor < 8)
    guess = ([np.median(true[close] / d[v, u][close])] if close.sum() > 40 else []) + (
        [np.median(floor[under] / d[under])] if under.sum() > 1500 else []
    )
    stand = float(at[i, 2] - level(at[i, :1] + mid[0], at[i, 1:2] + mid[1])[0] + mid[2])
    if len(guess) == 2 and close.sum() < 300 and 0.9 < stand < 1.12:
        k = guess[1] if abs(np.log(guess[0] / guess[1])) > 0.1 else np.sqrt(guess[0] * guess[1])
    else:
        k = guess[0] if guess else 1.0
    k = float(k)
    off = np.log(true / (d[v, u] * k))
    good = close & (np.abs(off) < 0.2)
    fix, mass = np.zeros((h, w), np.float32), np.zeros((h, w), np.float32)
    np.add.at(fix, (v[good], u[good]), off[good])
    np.add.at(mass, (v[good], u[good]), 1)
    fix = cv2.GaussianBlur(fix, (0, 0), 30) / (cv2.GaussianBlur(mass, (0, 0), 30) + 2e-3)
    before = np.median(np.abs(off[close])) if close.any() else 0
    d = d * k * np.exp(fix)
    after = np.median(np.abs(np.log(true / d[v, u]))[close]) if close.any() else 0
    own = d < 25
    level_here = under.sum() > 1500 and abs(np.log(np.median(floor[under] / d[under]))) < 0.08
    d = np.where(level_here & road & (floor > 12) & np.isfinite(floor), floor, d)
    swap = house & ((far > 20) | (np.abs(np.log(d / far)) > 0.35)) & (~own | (np.abs(np.log(d / far)) < 0.5))
    d = np.where(swap, far, d).astype(np.float32)
    known = own | swap | (level_here & road & np.isfinite(floor))
    p = ray * d[..., None]
    s = cv2.GaussianBlur(p, (0, 0), 1.5)
    n = np.cross(np.gradient(s, axis=1), np.gradient(s, axis=0))
    n = -n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)
    n[(n * ray).sum(2) > 0] *= -1
    n, p = n @ R[i], (p - t[i]) @ R[i]
    q = square[which]
    q = q * np.sign(-(way[..., :2] * q).sum(2, keepdims=True))
    agree = swap | np.isin(what, (2, 3)) & np.isfinite(far) & (np.abs(far - d) < np.maximum(0.8, 0.05 * d)) & (
        (n[..., :2] * q).sum(2) > 0.8
    )
    n[agree] = np.c_[q[agree], np.zeros(agree.sum())]
    n[np.isin(what, (0, 1)) & (n[..., 2] > 0.9)] = (0, 0, 1)
    jump = np.hypot(*np.gradient(np.log(np.maximum(d, 0.1)))) > 0.06
    use = (keep == 1) & known & (~jump | swap) & ((sure > np.percentile(sure, 15)) | swap)
    S.append(swap)
    D.append(d), N.append(n.astype(np.float32)), W.append(use), P.append(p.astype(np.float32))
    C.append(
        cv2.resize(cv2.imread(str(flat / "images" / name))[..., ::-1], (w, h), interpolation=cv2.INTER_AREA)
        / 255
        / np.exp(gain[i])
    )
    if i % 7 == 0:
        print(
            name,
            "scale",
            [round(float(q), 2) for q in guess],
            "miss before",
            round(float(before), 3),
            "after",
            round(float(after), 3),
            "near points",
            int(close.sum()),
            "eye",
            round(stand, 2),
            "used",
            round(k, 2),
            "ground fits",
            bool(level_here),
            "walls snapped",
            round(float(agree.mean()), 2),
            flush=True,
        )
h, w = D[0].shape
k = K * [[w / wide], [h / high], [1]]
pts, nor, col, siz = [], [], [], []
for i, name in enumerate(names):
    if rest := calm.over():
        calm.pause(rest)
    near = [j for j in np.argsort(np.linalg.norm(at - at[i], axis=1) + 5 * (1 - R[:, 2] @ R[i, 2]))[1:9]]
    votes, through = np.zeros((h, w)), np.zeros((h, w))
    for j in near:
        c = P[i] @ R[j].T + t[j]
        with np.errstate(divide="ignore", invalid="ignore"):
            u, v = c[..., 0] / c[..., 2] * k[0, 0] + k[0, 2], c[..., 1] / c[..., 2] * k[1, 1] + k[1, 2]
        ok = (c[..., 2] > 0.5) & (u >= 0) & (u < w - 1) & (v >= 0) & (v < h - 1)
        there, sound = np.zeros((h, w)), np.zeros((h, w), bool)
        there[ok] = D[j][v[ok].astype(int), u[ok].astype(int)]
        sound[ok] = W[j][v[ok].astype(int), u[ok].astype(int)]
        more = there / np.maximum(c[..., 2], 0.1) - 1
        votes += sound & (np.abs(more) < 0.06)
        through += sound & (more > 0.12)
    trust = (
        W[i]
        * np.where(votes >= 2, 1, np.where(votes == 1, 0.7, np.where((D[i] < 60) | S[i], 0.5, 0)))
        * (votes >= through)
    )
    lean = np.abs((N[i] * (P[i] - at[i])).sum(2)) / np.linalg.norm(P[i] - at[i], axis=2)
    np.savez_compressed(
        home / "prior" / f"{name[:-4]}.npz",
        depth=D[i].astype(np.float16),
        normal=(N[i] * 127).astype(np.int8),
        trust=(trust * 255).astype(np.uint8),
    )
    if name not in held:
        m = (trust > 0.4) & (D[i] < 120)
        (
            pts.append(P[i][m]),
            nor.append(N[i][m]),
            col.append(C[i][m]),
            siz.append(D[i][m] / k[0, 0] / np.sqrt(np.clip(lean[m], 0.06, 1))),
        )
    if i % 40 == 0:
        print(
            name,
            "trusted",
            round(float((trust > 0.4).mean()), 2),
            "of usable",
            round(float(W[i].mean()), 2),
            "seen by two",
            round(float((trust == 1).mean()), 2),
            flush=True,
        )
pts, nor, col, siz = map(np.concatenate, (pts, nor, col, siz))
cell = np.clip(siz * 1.5, 0.03, 0.6)
level = np.round(np.log2(cell / 0.03)).astype(int)
cell = 0.03 * 2.0**level
key = np.c_[np.floor(pts / cell[:, None]).astype(np.int64), level]
_, back, many = np.unique(key, axis=0, return_inverse=True, return_counts=True)
back = back.ravel()
mean = lambda x: np.stack([np.bincount(back, x[:, c]) / many for c in range(x.shape[1])], 1)
pts, nor, col, cell = mean(pts), mean(nor), mean(col), np.bincount(back, cell) / many
nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-6)
np.savez(
    home / "start.npz",
    at=pts.astype(np.float32),
    normal=nor.astype(np.float32),
    colour=col.clip(0, 1).astype(np.float32),
    size=cell.astype(np.float32),
)
print(
    len(pts),
    "start points, cells",
    {round(0.03 * 2**a, 2): int((np.isclose(cell, 0.03 * 2.0**a, rtol=0.2)).sum()) for a in range(5)},
)
print("points done,", calm.tell())
