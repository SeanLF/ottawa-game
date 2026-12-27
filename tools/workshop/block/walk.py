import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parents[2] / "builder"), str(HERE)]
import cv2
import numpy as np
from rule import K, R, at, flat, high, home, level, mid, names, t, wide
from scipy.spatial import cKDTree

run, out = sys.argv[2], sys.argv[3]
raw = open(home / "runs" / run / "splat.ply", "rb").read()
end = raw.index(b"end_header\n") + 11
head = raw[:end].decode()
field = [l.split()[2] for l in head.splitlines() if l.startswith("property")]
s = np.frombuffer(raw[end:], np.dtype([(f, "<f4") for f in field])).copy()
p = np.c_[s["x"], s["y"], s["z"]].astype(float)
solid, size = 1 / (1 + np.exp(-s["opacity"])), np.exp(np.c_[s["scale_0"], s["scale_1"]]).max(1)
time = np.array([int(n[:-4]) for n in names])
first, last = int(sys.argv[4]), int(sys.argv[5])
line = at[(time >= first) & (time <= last)]
steps = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line[:, :2], axis=0), axis=1))]
many = np.arange(0, steps[-1], 0.5)
path = np.stack([np.interp(many, steps, line[:, k]) for k in range(3)], 1)
far, who = cKDTree(path[:, :2]).query(p[:, :2], workers=3)
ground = level(p[:, 0] + mid[0], p[:, 1] + mid[1]) - mid[2]
rise = p[:, 2] - ground
why = np.zeros(len(p), int)
why[solid < 0.08] = 1
why[(far > 75)] = 2
why[(rise < -0.7) & (far < 25)] = 3
why[(far < 0.8) & (rise > 0.3) & (rise < 2.3)] = 4
why[(size > 1.2) & (far < 25)] = 5
rest = np.flatnonzero(why == 0)
views, sky = np.zeros(len(rest)), np.zeros(len(rest))
for n, name in enumerate(names):
    if time[n] < first - 4 or time[n] > last + 4:
        continue
    c = p[rest] @ R[n].T + t[n]
    ok = (c[:, 2] > 0.5) & (c[:, 2] < 90)
    u, v = np.full(len(rest), -1.0), np.full(len(rest), -1.0)
    u[ok], v[ok] = c[ok, 0] / c[ok, 2] * K[0, 0] + K[0, 2], c[ok, 1] / c[ok, 2] * K[1, 1] + K[1, 2]
    ok &= (u >= 0) & (u < wide) & (v >= 0) & (v < high)
    mask = cv2.imread(str(flat / "keep" / f"{name[:-4]}.png"), 0)
    got = mask[v[ok].astype(int), u[ok].astype(int)]
    views[np.flatnonzero(ok)[got > 0]] += 1
    sky[np.flatnonzero(ok)[got == 2]] += 1
why[rest[sky > np.maximum(0.2 * views, 0.5)]] = 6
why[rest[(views == 0) & (rise[rest] > 3)]] = 7
keep = why == 0
print(
    len(s),
    "splats; dropped: faint",
    (why == 1).sum(),
    "far",
    (why == 2).sum(),
    "under the ground",
    (why == 3).sum(),
    "in the rider's way",
    (why == 4).sum(),
    "too large",
    (why == 5).sum(),
    "on the sky of the photos",
    (why == 6).sum(),
    "high up and in no photo",
    (why == 7).sum(),
    "kept",
    keep.sum(),
)
s = s[keep]
bare = [f for f in field if not f.startswith("f_rest") and f not in ("nx", "ny", "nz")]
cut = np.zeros(len(s), np.dtype([(f, "<f4") for f in bare]))
for f in bare:
    cut[f] = s[f]
with open(out, "wb") as o:
    o.write(
        (
            f"ply\nformat binary_little_endian 1.0\nelement vertex {len(s)}\n"
            + "".join(f"property float {f}\n" for f in bare)
            + "end_header\n"
        ).encode()
    )
    o.write(cut.tobytes())
np.save(home / "path.npy", np.c_[path[:, :2] + mid[:2], path[:, 2] + mid[2]])
print("path", round(steps[-1]), "m from", (path[0, :2] + mid[:2]).round(1), "to", (path[-1, :2] + mid[:2]).round(1))
