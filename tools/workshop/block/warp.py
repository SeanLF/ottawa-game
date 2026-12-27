import pathlib
import sys

import cv2
import numpy as np

cv2.setNumThreads(2)
home = pathlib.Path(sys.argv[1])
flat = home / "flat"
z = np.load(flat / "cams.npz")
names, R, t, K, gain, (wide, high) = [str(n) for n in z["names"]], z["R"], z["t"], z["K"], z["gain"], z["size"]
at = -np.einsum("nji,nj->ni", R, t)
h, w = 378, 504
k = K * [[w / wide], [h / high], [1]]
v, u = np.mgrid[:h, :w] + 0.5
ray = np.stack([(u - k[0, 2]) / k[0, 0], (v - k[1, 2]) / k[1, 1], np.ones_like(u)], -1)
flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)


def load(n):
    p = np.load(home / "prior" / f"{n[:-4]}.npz")
    keep = cv2.resize(cv2.imread(str(flat / "keep" / f"{n[:-4]}.png"), 0), (w, h), interpolation=cv2.INTER_NEAREST) == 1
    return (
        cv2.resize(cv2.imread(str(flat / "images" / n)), (w, h), interpolation=cv2.INTER_AREA)[..., ::-1] / 255.0,
        p["depth"].astype(float),
        p["trust"] / 255.0,
        keep,
    )


db = lambda a, b: -10 * np.log10(np.mean((a - b) ** 2) + 1e-9)
rows = []
for i in range(4, len(names) - 5, 6):
    a, d, tr, ka = load(names[i])
    X = (ray * d[..., None] - t[i]) @ R[i]
    for step in (1, 3):
        j = i + step
        b, e, _, kb = load(names[j])
        c = X @ R[j].T + t[j]
        with np.errstate(divide="ignore", invalid="ignore"):
            m = np.stack(
                [c[..., 0] / c[..., 2] * k[0, 0] + k[0, 2] - 0.5, c[..., 1] / c[..., 2] * k[1, 1] + k[1, 2] - 0.5], -1
            ).astype(np.float32)
        m[c[..., 2] < 0.5] = -9
        there = cv2.remap(e.astype(np.float32), m[..., 0], m[..., 1], cv2.INTER_NEAREST)
        other = cv2.remap(b.astype(np.float32), m[..., 0], m[..., 1], cv2.INTER_LINEAR)
        ok = (
            ka
            & (tr > 0.4)
            & (cv2.remap(kb.astype(np.uint8), m[..., 0], m[..., 1], cv2.INTER_NEAREST) > 0)
            & (np.abs(there / np.maximum(c[..., 2], 0.1) - 1) < 0.06)
        )
        if ok.sum() < 4000:
            continue
        tuned = other * np.exp(gain[i] - gain[j])
        best = other * np.exp(np.median(np.log(a[ok].clip(0.02)) - np.log(other[ok].clip(0.02)), axis=0))
        g = lambda x: (np.clip(np.where(ok[..., None], x, a), 0, 1).mean(2) * 255).astype(np.uint8)
        f = np.linalg.norm(flow.calc(g(a), g(best), None), axis=2)
        near = lambda lo, hi: (
            round(float(np.median(f[ok & (d >= lo) & (d < hi)])), 2)
            if (ok & (d >= lo) & (d < hi)).sum() > 500
            else None
        )
        rows.append(
            (
                step,
                db(a[ok], other[ok]),
                db(a[ok], tuned[ok]),
                db(a[ok], best[ok]),
                near(0, 5),
                near(5, 15),
                near(15, 200),
                ok.mean(),
            )
        )
        print(
            names[i][:-4],
            names[j][:-4],
            [None if x is None else round(float(x), 2) for x in rows[-1][1:]],
            "apart",
            round(float(np.linalg.norm(at[i] - at[j])), 1),
            flush=True,
        )
for s in (1, 3):
    q = np.array([[np.nan if x is None else x for x in r] for r in rows if r[0] == s], float)
    print(
        "step",
        s,
        "raw, our gain, best gain dB; shift px under 5 m, 5 to 15, beyond; shared",
        np.round(np.nanmedian(q[:, 1:], 0), 2),
    )
