import math
import pathlib
import sys

import cv2
import numpy as np
import pycolmap

cv2.setNumThreads(3)
home, wide, high, focal = pathlib.Path(sys.argv[1]), 1600, 1200, float(sys.argv[2])
r = pycolmap.Reconstruction(home / "world")
cam = next(iter(r.cameras.values()))
fx, fy, cx, cy, *bend = cam.params
A, K = (
    np.array([[fx, 0, cx], [0, fy, cy], [0, 0, 1]]),
    np.array([[focal, 0, wide / 2], [0, focal, high / 2], [0, 0, 1]]),
)
mx, my = cv2.fisheye.initUndistortRectifyMap(A, np.array(bend), np.eye(3), K, (wide, high), cv2.CV_32FC1)
inside = (mx > 1) & (mx < cam.width - 2) & (my > 1) & (my < cam.height - 2)
sx, sy = mx / cam.width * 960, my / cam.height * 720
bars = (sy > 330) & ((sx < 195) | (sx > 730))
shots = sorted((i for i in r.images.values() if i.has_pose), key=lambda i: i.name)
out = home / "flat"
for d in ("images", "keep"):
    (out / d).mkdir(parents=True, exist_ok=True)
seen, rows = {}, []
for n, i in enumerate(shots):
    raw = cv2.imread(str(home / "raw" / i.name))
    what = cv2.imread(str(home / "what" / f"{i.name[:-4]}.png"), 0)
    even = cv2.remap(raw, mx, my, cv2.INTER_CUBIC)
    if not (out / "images" / i.name).exists():
        cv2.imwrite(str(out / "images" / i.name), even, [cv2.IMWRITE_JPEG_QUALITY, 95])
    k = cv2.remap(what, sx.astype(np.float32), sy.astype(np.float32), cv2.INTER_NEAREST)
    moving = cv2.dilate((k > 10).astype(np.uint8), np.ones((13, 13))) > 0
    keep = np.where(k == 10, 2, 1)
    edge = cv2.morphologyEx((k == 10).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((5, 5))) > 0
    if (k == 10).any():
        light = even.min(2).astype(float) / max(float(np.median(even.min(2)[k == 10])), 40)
        twigs = cv2.dilate((k == 8).astype(np.uint8), np.ones((9, 9))) > 0
        keep[twigs & (light > 0.5)] = 0
        keep[twigs & (light > 0.75)] = 2
    keep[moving | (edge & ~twigs if (k == 10).any() else edge) | bars | ~inside] = 0
    cv2.imwrite(str(out / "keep" / f"{i.name[:-4]}.png"), keep.astype(np.uint8))
    cv2.imwrite(str(out / "keep" / f"{i.name[:-4]}_what.png"), k)
    soft = cv2.GaussianBlur(raw, (0, 0), 2)
    for p in i.points2D:
        if p.has_point3D() and r.points3D[p.point3D_id].track.length() >= 3:
            u, v = int(p.xy[0]), int(p.xy[1])
            c = soft[min(v, cam.height - 1), min(u, cam.width - 1), ::-1].astype(float)
            if 12 < c.min() and c.max() < 245:
                rows.append((n, seen.setdefault(p.point3D_id, len(seen)), *np.log(c)))
rows = np.array(rows)
who, pt, val = rows[:, 0].astype(int), rows[:, 1].astype(int), rows[:, 2:]
gain, base = np.zeros((len(shots), 3)), np.zeros((len(seen), 3))
for _ in range(40):
    w = 1 / (0.08 + np.abs(val - gain[who] - base[pt]))
    for c in range(3):
        base[:, c] = np.bincount(pt, w[:, c] * (val - gain[who])[:, c], len(seen)) / np.maximum(
            np.bincount(pt, w[:, c], len(seen)), 1e-9
        )
        gain[:, c] = np.bincount(who, w[:, c] * (val - base[pt])[:, c], len(shots)) / np.maximum(
            np.bincount(who, w[:, c], len(shots)), 1e-9
        )
    gain -= np.median(gain, 0)
print(
    "lens",
    [round(float(v), 3) for v in cam.params],
    "field",
    round(math.degrees(2 * math.atan(wide / 2 / focal))),
    "deg, usable",
    round(100 * float((inside & ~bars).mean())),
    "%",
)
print(
    "exposure against the middle photo:",
    np.exp(np.percentile(gain, [0, 10, 50, 90, 100], 0)).round(2).tolist(),
    "left over",
    round(float(np.median(np.abs(val - gain[who] - base[pt]))), 3),
)
R = np.array([i.cam_from_world().rotation.matrix() for i in shots])
t = np.array([i.cam_from_world().translation for i in shots])
np.savez(out / "cams.npz", names=[i.name for i in shots], R=R, t=t, K=K, size=[wide, high], gain=gain)
