import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parents[2] / "builder"), str(HERE)]
import cv2
import numpy as np
import pycolmap
import shapely
from scipy.ndimage import map_coordinates

from land import heights, world


def level(x, y, kind=0):
    out = np.zeros(len(x))
    for a, b in {(int(p // 512), int(q // 512)) for p, q in zip(x, y)}:
        m = (x // 512 == a) & (y // 512 == b)
        out[m] = map_coordinates(
            heights(a, b)[kind], [y[m] - b * 512 + 23.5, x[m] - a * 512 + 23.5], order=1, mode="nearest"
        )
    return out


home = pathlib.Path(sys.argv[1])
flat = home / "flat"
z = np.load(flat / "cams.npz")
names, R, t, K, gain, (wide, high) = [str(n) for n in z["names"]], z["R"], z["t"], z["K"], z["gain"], z["size"]
mid = np.array(json.loads((home / "mid.json").read_text()))
at = -np.einsum("nji,nj->ni", R, t)
h, w = 378, 504
k = K * [[w / wide], [h / high], [1]]
v, u = np.mgrid[:h, :w] + 0.5
ray = np.stack([(u - k[0, 2]) / k[0, 0], (v - k[1, 2]) / k[1, 1], np.ones_like(u)], -1)
low = np.floor((at[:, :2].min(0) + mid[:2] - 60) * 2) / 2
gx, gy = np.arange(low[0], at[:, 0].max() + mid[0] + 60, 0.5), np.arange(low[1], at[:, 1].max() + mid[1] + 60, 0.5)
Z = level(*[q.ravel() for q in np.meshgrid(gx, gy)]).reshape(len(gy), len(gx)).astype(np.float32) - mid[2]


def ground(o, way, tries=6):
    d = (
        o[2]
        - cv2.remap(
            Z,
            np.float32([[(o[0] + mid[0] - gx[0]) * 2]]),
            np.float32([[(o[1] + mid[1] - gy[0]) * 2]]),
            cv2.INTER_LINEAR,
        )[0, 0]
    ) / np.maximum(-way[..., 2], 1e-4)
    for _ in range(tries):
        d = np.clip(d, 0.1, 60)
        p = o + way * d[..., None]
        g = cv2.remap(
            Z,
            ((p[..., 0] + mid[0] - gx[0]) * 2).astype(np.float32),
            ((p[..., 1] + mid[1] - gy[0]) * 2).astype(np.float32),
            cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_REPLICATE,
        )
        d = 0.5 * d + 0.5 * (o[2] - g) / np.maximum(-way[..., 2], 1e-4)
    return np.where((way[..., 2] < -0.02) & (d < 40), d, np.inf)


def tops(reach=420):
    zone, ends, high = shapely.box(*(at[:, :2].min(0) + mid[:2] - reach), *(at[:, :2].max(0) + mid[:2] + reach)), [], []
    for e in world()[0]:
        if not e[1].intersects(zone):
            continue
        a, b, c, d = e[1].bounds
        x, y = [q.ravel() for q in np.meshgrid(np.arange(a, c, 2) + 0.7, np.arange(b, d, 2) + 0.7)]
        m = shapely.contains_xy(e[1], x, y)
        if not m.any():
            continue
        top = np.percentile(level(x[m], y[m], 1), 95) - mid[2]
        for p in getattr(e[1], "geoms", [e[1]]):
            q = np.asarray(p.exterior.coords)[:, :2] - mid[:2]
            ends.append(np.stack([q[:-1], q[1:]], 1))
            high += [top] * (len(q) - 1)
    return np.concatenate(ends), np.array(high)


F, top = tops()


def fronts(o, way, bins=1440, deep=14):
    turn = np.arange(bins) / bins * 2 * np.pi
    dx, dy = np.cos(turn)[:, None], np.sin(turn)[:, None]
    e, q = F[:, 1] - F[:, 0], F[:, 0] - o[:2]
    det = dy * e[:, 0] - dx * e[:, 1]
    with np.errstate(divide="ignore", invalid="ignore"):
        s, a = (q[:, 1] * e[:, 0] - q[:, 0] * e[:, 1]) / det, (dx * q[:, 1] - dy * q[:, 0]) / det
    s = np.where((a >= 0) & (a <= 1) & (s > 0.3) & (s < 420), s, np.inf)
    who = np.argsort(s, axis=1)[:, :deep]
    s = np.take_along_axis(s, who, 1)
    b = np.round(np.arctan2(way[..., 1], way[..., 0]) / 2 / np.pi * bins).astype(int) % bins
    flat = np.hypot(way[..., 0], way[..., 1])
    best, wall = np.full(way.shape[:2], np.inf), np.full(way.shape[:2], -1)
    for n in range(deep):
        d = s[b, n] / flat
        hit = (
            np.isinf(best) & np.isfinite(d) & (o[2] + way[..., 2] * np.where(np.isfinite(d), d, 0) < top[who[b, n]] + 1)
        )
        best[hit], wall[hit] = d[hit], who[b, n][hit]
    return best, wall


if __name__ == "__main__":
    r = pycolmap.Reconstruction(home / "world")
    shots = {i.name: i for i in r.images.values()}
    out = []
    for i, n in enumerate(names):
        way = ray @ R[i]
        g, (b, _) = ground(at[i], way), fronts(at[i], way)
        what = cv2.resize(
            cv2.imread(str(flat / "keep" / f"{n[:-4]}_what.png"), 0), (w, h), interpolation=cv2.INTER_NEAREST
        )
        keep = (
            cv2.resize(cv2.imread(str(flat / "keep" / f"{n[:-4]}.png"), 0), (w, h), interpolation=cv2.INTER_NEAREST)
            == 1
        )
        d = np.load(home / "prior" / f"{n[:-4]}.npz")["depth"].astype(float)
        X = np.array(
            [
                r.points3D[p.point3D_id].xyz
                for p in shots[n].points2D
                if p.has_point3D() and r.points3D[p.point3D_id].track.length() >= 3
            ]
        )
        c = X @ R[i].T + t[i]
        x, y = c[:, 0] / c[:, 2] * k[0, 0] + k[0, 2], c[:, 1] / c[:, 2] * k[1, 1] + k[1, 2]
        ok = (c[:, 2] > 0.5) & (x >= 0) & (x < w) & (y >= 0) & (y < h)
        x, y, c = x[ok].astype(int), y[ok].astype(int), c[ok, 2]
        onroad, onwall = np.isin(what[y, x], (0, 1)) & (g[y, x] < 25), (what[y, x] == 2) & (b[y, x] < 40)
        m = lambda q: round(float(np.median(q)), 2) if len(q) > 15 else None
        floor = np.isin(what, (0, 1)) & keep & (g < 12)
        front = (what == 2) & keep & (b < 25)
        hgt = (
            at[i, 2]
            - cv2.remap(
                Z,
                np.float32([[(at[i, 0] + mid[0] - gx[0]) * 2]]),
                np.float32([[(at[i, 1] + mid[1] - gy[0]) * 2]]),
                cv2.INTER_LINEAR,
            )[0, 0]
        )
        out.append(
            (
                n[:-4],
                round(float(hgt), 2),
                m(c[onroad] / g[y, x][onroad]),
                int(onroad.sum()),
                m(d[floor] / g[floor]),
                m(c[onwall] / b[y, x][onwall]),
                int(onwall.sum()),
                m(d[front] / b[front]),
            )
        )
    print(
        "photo, camera height, matched points on ground / our ground, how many, estimated depth / our ground, matched on walls / our walls, how many, estimated / our walls"
    )
    for q in out[::4]:
        print(*q)
