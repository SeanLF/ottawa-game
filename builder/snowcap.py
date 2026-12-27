import cv2
import numpy as np
from scipy import ndimage

DEEP = {
    "bench_back": 0.09,
    "bench_block": 0.1,
    "bench_flat": 0.1,
    "bench_curve": 0.09,
    "bench_high": 0.09,
    "picnic": 0.1,
    "table_shared": 0.11,
    "bin_slats": 0.07,
    "post_box": 0.07,
    "news_box": 0.07,
    "muskoka": 0.07,
    "muskoka_wood": 0.07,
    "muskoka_table": 0.09,
    "shelter_town": 0.13,
    "pingpong": 0.11,
    "chess": 0.09,
    "bookcase": 0.09,
    "recycling": 0.08,
    "sandbox": 0.12,
    "bleacher": 0.11,
    "fountain_bowl": 0.1,
    "signal_head": 0.05,
    "charger": 0.05,
    "meter": 0.035,
    "bollard_town": 0.04,
    "plaque": 0.04,
    "springer": 0.04,
    "balance": 0.05,
    "art_stones": 0.08,
    "art_loop": 0.05,
}
CODE = 13
BASE = 0.002
ROUND = 0.045
MORE = 1.45
LEAST = 0.2
STEEP = 0.8
STEP = 0.05


def seen(at, tri, step):
    low = at[:, [0, 2]].min(0) - 3 * step
    size = np.ceil((at[:, [0, 2]].max(0) + 3 * step - low) / step).astype(int) + 1
    top = np.full(size, -9.0)
    up = np.zeros(size)
    for a, b, c in at[tri]:
        n = np.cross(b - a, c - a)
        far = np.linalg.norm(n)
        if far < 1e-10 or abs(n[1]) / far < 0.05:
            continue
        p, q, r = (v[[0, 2]] for v in (a, b, c))
        i, j = (
            np.floor((np.minimum(np.minimum(p, q), r) - low) / step).astype(int),
            np.ceil((np.maximum(np.maximum(p, q), r) - low) / step).astype(int) + 1,
        )
        g = np.stack(np.meshgrid(np.arange(i[0], j[0]), np.arange(i[1], j[1]), indexing="ij"), -1)
        o = low + g * step
        d = (q[1] - r[1]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[1] - r[1])
        u = ((q[1] - r[1]) * (o[..., 0] - r[0]) + (r[0] - q[0]) * (o[..., 1] - r[1])) / d
        v = ((r[1] - p[1]) * (o[..., 0] - r[0]) + (p[0] - r[0]) * (o[..., 1] - r[1])) / d
        w = 1 - u - v
        hit = (u >= -1e-6) & (v >= -1e-6) & (w >= -1e-6)
        y = u * a[1] + v * b[1] + w * c[1]
        s = tuple(g[hit].T)
        y = y[hit]
        new = y > top[s]
        s = tuple(k[new] for k in s)
        top[s] = y[new]
        up[s] = abs(n[1]) / far
    return low, top, up


def cap(at, tri, deep):
    wide = np.ptp(at[:, [0, 2]], axis=0).max()
    step = max(0.02, wide / 130)
    low, top, up = seen(at, tri, step)
    flat = (up > STEEP) & (top > LEAST)
    k = 2 * round(0.03 / step) + 1
    lines = [np.ones(q, np.uint8) for q in ((k, 1), (1, k))]
    level = np.where(flat, top, -9.0)
    shut = np.maximum(*(cv2.erode(cv2.dilate(level.astype(np.float32), q), q) for q in lines))
    fill = (shut > LEAST) & (top < shut + 0.01)
    y = np.where(flat, top, shut)
    on = flat | fill
    on &= ndimage.uniform_filter(on.astype(float), 3) > 0.5
    jump = np.zeros_like(on)
    for axis in (0, 1):
        d = np.abs(np.diff(y, axis=axis)) > STEP
        e = [(0, 0), (0, 0)]
        e[axis] = (0, 1)
        f = [(0, 0), (0, 0)]
        f[axis] = (1, 0)
        jump |= (np.pad(d, e) & (y < np.roll(y, -1, axis))) | (np.pad(d, f) & (y < np.roll(y, 1, axis)))
    on &= ~(jump & on)
    name, count = ndimage.label(on)
    size = ndimage.sum(on, name, range(1, count + 1)) * step * step
    on &= np.isin(name, 1 + np.flatnonzero(np.array(size) > 0.004))
    if not on.any():
        return None
    away = ndimage.distance_transform_edt(on) * step
    soft = np.random.default_rng(7).normal(size=on.shape)
    soft = ndimage.gaussian_filter(soft, 0.09 / step)
    soft /= abs(soft).max() + 1e-9
    t = np.clip((away - step * 0.9) / ROUND, 0, 1)
    h = MORE * deep * np.sqrt(1 - (1 - t) ** 2) * (1 + 0.22 * soft)
    quad = on[:-1, :-1] & on[1:, :-1] & on[:-1, 1:] & on[1:, 1:]
    for a, b in (((0, 0), (1, 0)), ((0, 0), (0, 1)), ((1, 1), (1, 0)), ((1, 1), (0, 1))):
        cut = lambda o: y[o[0] : o[0] + quad.shape[0], o[1] : o[1] + quad.shape[1]]
        quad &= abs(cut(a) - cut(b)) < STEP
    if not quad.any():
        return None
    n = np.full(on.shape, -1)
    i, j = np.nonzero(quad)
    used = np.zeros_like(on)
    for a, b in ((0, 0), (1, 0), (0, 1), (1, 1)):
        used[i + a, j + b] = True
    n[used] = np.arange(used.sum())
    gx, gz = np.nonzero(used)
    full = y + h
    p = np.c_[low[0] + gx * step, full[used] + BASE, low[1] + gz * step]
    to = ndimage.distance_transform_edt(~on, return_distances=False, return_indices=True)
    dy = [np.clip(q[used], -5, 5) for q in np.gradient(np.where(on, full, full[tuple(to)] - MORE * deep), step)]
    m = np.c_[-dy[0], np.ones(len(p)), -dy[1]]
    m /= np.linalg.norm(m, axis=1)[:, None]
    tris = np.r_[np.c_[n[i, j], n[i, j + 1], n[i + 1, j]], np.c_[n[i + 1, j], n[i, j + 1], n[i + 1, j + 1]]]
    return p, m, np.c_[np.zeros(len(p)), h[used]], tris


def covered(name, at, up, dye, uv, tri):
    made = cap(at, tri, DEEP[name]) if name in DEEP else None
    if made is None:
        return at, up, dye, uv, tri
    p, m, rise, t = made
    side = np.clip((m[:, 1] - 0.35) / 0.5, 0, 1)[:, None]
    snow = np.c_[
        np.round(np.array([[196.0, 210.0, 230.0]]) * (1 - side) + np.array([[232.0, 238.0, 246.0]]) * side),
        np.full(len(p), CODE * 16 + 8),
    ]
    return np.r_[at, p], np.r_[up, m], np.r_[dye, snow], np.r_[uv, rise], np.r_[tri, t + len(at)]
