import base64
import io
import json
import os
import pathlib
import sys
import time

import numpy as np
import torch
from PIL import Image
from scipy.ndimage import distance_transform_edt

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
t0 = time.time()
d = pathlib.Path(sys.argv[1])
out = sys.argv[2]
photo = sys.argv[3]
z = np.load(d / "shape.npz")
r = np.load(d / "rig.npz")
F = z["faces"]
tri = z["tri"]
g = z["ground"]
solid = z["solid"]
dev = "mps"
I = torch.nn.functional
tt = lambda a: torch.tensor(np.asarray(a), dtype=torch.float32, device=dev)
names2 = [str(n) for n in z["names"]]
names = [str(n) for n in r["names"]]
pic = (
    torch.stack([torch.from_numpy(np.asarray(Image.open(d / "images" / n).convert("RGB"))) for n in names])
    .permute(0, 3, 1, 2)
    .to(dev)
    .float()
    / 255
)
what = torch.from_numpy(np.load(d / "what.npz")["what"]).to(dev)
V, hh, ww = what.shape
grow = lambda m, k: I.max_pool2d(m[:, None].float(), k, 1, k // 2)
logo = torch.ones(V, 1, hh, ww, device=dev)
logo[:, :, int(hh * 0.88) :, : int(ww * 0.24)] = 0
moving = grow(what >= 11, 13)
thin = grow((what >= 5) & (what <= 8), 5)
sky = grow(what == 10, 3)
wallok = (1 - moving) * (1 - thin) * (1 - sky) * logo * (1 - (what <= 1)[:, None].float())
roadok = (1 - moving) * (1 - thin) * logo * ((what <= 1) | (what == 9))[:, None].float()
gain = torch.ones(V, 3, 1, 1, device=dev)
C = tt(z["C"])
W = tt(z["W"])
fx, fy, cx, cy, k1, k2, k3, k4 = [float(v) for v in r["lens"]]


def look(P, v, ok):
    q = (P - C[v]) @ W[v].T
    f = q[:, 2] > 0.3
    a = q[:, 0] / q[:, 2].clamp(min=0.3)
    b = q[:, 1] / q[:, 2].clamp(min=0.3)
    s = torch.hypot(a, b).clamp(min=1e-6)
    th = torch.atan(s)
    t2 = th * th
    m = th * (1 + t2 * (k1 + t2 * (k2 + t2 * (k3 + t2 * k4)))) / s
    u = fx * a * m + cx
    w = fy * b * m + cy
    f &= (th < 1.12) & (u > 3) & (u < ww - 3) & (w > 3) & (w < hh - 3)
    at = torch.stack([u / ww * 2 - 1, w / hh * 2 - 1], 1)[None, None]
    o = I.grid_sample(torch.cat([pic[v], ok[v]])[None], at, mode="bilinear", align_corners=False)[0, :, 0].T
    return o[:, :3], o[:, 3] * f * (o[:, 3] > 0.98)


cam = z["C"]
A, B = F[:, :2], F[:, 2:4]
n = np.c_[(B - A)[:, 1], -(B - A)[:, 0]]
ln = np.linalg.norm(B - A, axis=1)
n /= ln[:, None]
mid = (A + B) / 2
dist = np.min(
    [
        np.hypot(*((A + (B - A) * u)[:, None] - cam[None, :, :2]).transpose(2, 0, 1)).min(1)
        for u in np.linspace(0, 1, 9)
    ],
    0,
)
faced = np.max(((cam[None, :, :2] - mid[:, None]) * n[:, None]).sum(2), 1) > 2
pick = np.where((dist < 45) & faced & (ln > 1.2) & (F[:, 5] - F[:, 4] > 2))[0]
Sa, Sb = A[dist < 60], B[dist < 60]


def open2(P, c, skip):
    a, b = Sa[None], Sb[None]
    p = P[:, None]
    e = c - p
    f = b - a
    den = e[..., 0] * f[..., 1] - e[..., 1] * f[..., 0]
    den = np.where(np.abs(den) < 1e-9, 1e-9, den)
    u = ((a - p)[..., 0] * f[..., 1] - (a - p)[..., 1] * f[..., 0]) / den
    v = ((a - p)[..., 0] * e[..., 1] - (a - p)[..., 1] * e[..., 0]) / den
    return ~((u > 1e-3) & (u < 0.999) & (v > 0) & (v < 1)).any(1)


SZ = 4096
page = np.zeros((SZ, SZ, 4), np.uint8)
shelf = [0, 0, 0]
uv = np.full((len(F), 4), -1.0)
mean = np.full((len(F), 3), -1.0)
tops = np.zeros((len(F), 2))
PX = 34
log = []
steps = np.arange(-2.5, 6.6, 0.25)


def place(w, h):
    if shelf[0] + w + 4 > SZ:
        shelf[0] = 0
        shelf[1] += shelf[2] + 4
        shelf[2] = 0
    if shelf[1] + h > SZ:
        return None
    x, y = shelf[0], shelf[1]
    shelf[0] += w + 4
    shelf[2] = max(shelf[2], h)
    return x, y


def mix(P, N, views, ok, vis, strict, cmin, far, shape=None):
    cs, ws = [], []
    for v in views:
        c, m = look(P, v, ok)
        e = C[v] - P
        l = e.norm(dim=1)
        cos = ((e * N).sum(1) / l).clamp(min=0)
        cs.append(c)
        ws.append(m * vis[v] * (cos > cmin) * (l < far) * (cos**1.5 / l.clamp(min=2)))
    c0 = torch.stack(cs)
    w = torch.stack(ws)
    top, ix = w.topk(min(7, len(views)), dim=0)
    c = c0.gather(0, ix[..., None].expand(-1, -1, 3))
    have = (top > 0).sum(0)
    some = top > 0
    med = torch.where(some[..., None], c, torch.full_like(c, float("nan"))).nanmedian(0)[0].nan_to_num(0)
    if shape:
        val = (w > 0).float()
        off = (c0 - med).norm(dim=2) * val
        k = lambda x: I.avg_pool2d(x.view(len(views), 1, *shape), (25, 25), 1, 12, count_include_pad=False).view(
            len(views), -1
        )
        off = k(off) / k(val).clamp(min=1e-3)
        best = w * torch.exp(-((off / strict) ** 2))
        f = (best / best.max(0)[0].clamp(min=1e-12)) ** 14 * val
        c = c0
    else:
        off = (c - med).norm(dim=2)
        f = (top / top.max(0)[0].clamp(min=1e-9)) ** 14 * (torch.exp(-((off / strict) ** 2)) + 1e-4) * some
    return (c * f[..., None]).sum(0) / f.sum(0).clamp(min=1e-12)[:, None], have, off


for i in pick[np.argsort(-((np.minimum(F[pick, 5], F[pick, 4] + 23) - F[pick, 4]) * np.minimum(ln[pick], 20)))]:
    a, b, z0, z1, N = A[i], B[i], F[i, 4], min(F[i, 5], F[i, 4] + 23), n[i]
    L = ln[i]
    H = z1 - z0
    views = [
        v
        for v in range(V)
        if ((cam[v, :2] - a) * N).sum() > 1.5
        and np.hypot(*(cam[v, :2] - (a + (b - a) * np.clip(((cam[v, :2] - a) * (b - a)).sum() / L**2, 0, 1)))) < 40
    ]
    if len(views) < 2:
        continue
    nu = max(2, int(L * 2))
    us = (np.arange(nu) + 0.5) / nu
    vis = np.stack([open2(a + (b - a) * us[:, None] + N * 0.05, cam[v, :2], i) for v in views])
    base = tt([*a, z0])
    du = tt([*(b - a) / L, 0])
    dv = tt([0, 0, 1])
    Nt = tt([*N, 0])
    if not vis.any():
        continue
    gu, gv = max(4, int(L * 5)), max(4, int(H * 5))
    U, Vv = torch.meshgrid(
        (torch.arange(gu, device=dev) + 0.5) / 5, (torch.arange(gv, device=dev) + 0.5) / 5, indexing="ij"
    )
    P0 = base + U.reshape(-1, 1) * du + Vv.reshape(-1, 1) * dv
    vz = {
        v: tt(vis[k][np.minimum((U.reshape(-1).cpu().numpy() / L * nu).astype(int), nu - 1)])
        for k, v in enumerate(views)
    }
    costs = []
    for o in steps:
        P = P0 - Nt * float(o)
        cs, ms = [], []
        for v in views:
            c, m = look(P, v, wallok)
            l = (C[v] - P).norm(dim=1)
            cs.append(c)
            co = ((C[v] - P) * Nt).sum(1) / l
            ms.append(m * vz[v] * (co > 0.42) * (l < 32) * co / l)
        c = torch.stack(cs)
        m = torch.stack(ms)
        top, ix = m.topk(min(5, len(views)), dim=0)
        c = c.gather(0, ix[..., None].expand(-1, -1, 3))
        w = (top > 0).float()[..., None]
        k = w.sum(0).clamp(min=1)
        mu = (c * w).sum(0) / k
        e = ((c - mu).abs() * w).sum(0) / k
        costs.append(torch.where(k[:, 0] >= 2, e.sum(1), torch.full_like(e[:, 0], float("nan"))).view(gu, gv))
    Q = torch.stack(costs)
    fin = torch.isfinite(Q).float()
    kk = min(25, gu // 2 * 2 - 1)
    av = lambda x: I.avg_pool1d(x[:, None], kk, 1, kk // 2, count_include_pad=False)[:, 0] if kk > 1 else x
    sm = 0.07 * np.abs(steps[:, None] - steps[None])
    o = torch.zeros(1, 1, gu, gv, device=dev)
    low = min(gv, int(4.4 * 5))
    paths = []
    for lo, hi in ((low, gv), (0, low)):
        if hi - lo < 5:
            continue
        num = (Q.nan_to_num(0) * fin)[:, :, lo:hi].sum(2)
        den = fin[:, :, lo:hi].sum(2)
        cu = (av(num) / av(den).clamp(min=1e-3)).cpu().numpy()
        few = (av(den) < (hi - lo) * 0.12).cpu().numpy()
        lean = paths[0] if paths else np.zeros(gu)
        cu = np.where(few, 0.2, cu) + np.abs(steps[:, None] - lean[None]) * 0.0012
        D = cu[:, 0].copy()
        back = []
        for q in range(1, gu):
            e = D[None] + sm
            k = e.argmin(1)
            back.append(k)
            D = e[np.arange(len(steps)), k] + cu[:, q]
        k = int(D.argmin())
        path = [k]
        for bk in back[::-1]:
            k = int(bk[k])
            path.append(k)
        path = steps[np.array(path[::-1])]
        path = np.convolve(np.pad(path, 8, mode="edge"), np.ones(17) / 17, "valid")
        paths.append(path)
        o[0, 0, :, lo:hi] = tt(path)[:, None]
    path = paths[0]
    w, h = min(SZ - 4, int(L * PX)), int(H * PX)
    vv, uu = torch.meshgrid(
        (torch.arange(h, device=dev) + 0.5) / h * H, (torch.arange(w, device=dev) + 0.5) / w * L, indexing="ij"
    )
    of = I.grid_sample(
        o.transpose(2, 3),
        torch.stack([uu / L * 2 - 1, vv / H * 2 - 1], 2)[None],
        align_corners=False,
        padding_mode="border",
        mode="nearest",
    )[0, 0]
    P = base + uu.reshape(-1, 1) * du + vv.reshape(-1, 1) * dv - of.reshape(-1, 1) * Nt
    ui = np.minimum((uu.reshape(-1).cpu().numpy() / L * nu).astype(int), nu - 1)
    vf = {v: tt(vis[k])[torch.from_numpy(ui).to(dev)] for k, v in enumerate(views)}
    col, have, _ = mix(P, Nt, views, wallok, vf, 0.13, 0.36, 34, (h, w))
    al = (have >= 1).float().view(1, 1, h, w)
    part = float(al.mean())
    if part < 0.08:
        continue
    spot = place(w, h)
    if spot is None:
        log.append("full")
        continue
    lum = (col.mean(1) * (have >= 1)).view(h, w)
    cov = al[0, 0]
    rows = (cov.sum(1) / w).cpu().numpy()
    okr = np.where(rows > 0.55)[0]
    top = float(okr.max() / PX) if len(okr) else 0
    per = 0.0
    if top > 8:
        y0 = int(4.5 * PX)
        y1 = int(top * PX)
        X2 = (
            lum[y0:y1]
            - I.avg_pool2d(lum[y0:y1][None, None], (2 * PX + 1, 1), 1, (PX, 0), count_include_pad=False)[0, 0]
        )
        best = -1
        for lag in range(int(2.7 * PX), min(int(4.6 * PX), (y1 - y0) // 2)):
            q1, q2 = X2[lag:], X2[:-lag]
            e = float((q1 * q2).mean() / (q1.std() * q2.std() + 1e-6))
            if e > best:
                best, per = e, lag / PX
        per = per * (2 if top - 4.5 > 2.1 * per else 1)
    tops[i] = [top, per]
    seen = (have >= 1).view(h, w).cpu().numpy()
    dt, near = distance_transform_edt(~seen, sampling=(1, 2), return_indices=True)
    full = col.view(h, w, 3)[torch.from_numpy(near[0]).to(dev), torch.from_numpy(near[1]).to(dev)]
    blur = I.interpolate(
        I.avg_pool2d(full.permute(2, 0, 1)[None], 33, 8, 16, count_include_pad=False), (h, w), mode="bilinear"
    )[0].permute(1, 2, 0)
    mixd = tt(np.clip(dt / 40, 0, 1))[..., None]
    full = full * (1 - mixd) + blur * mixd
    soft = tt(np.clip(1 - (dt - 3.2 * PX) / PX, 0, 1))
    im = torch.cat([full, soft[..., None]], 2).clamp(0, 1)
    mean[i] = (col[have >= 1].mean(0)).cpu().numpy()
    im = (im * 255).byte().flip(0).cpu().numpy()
    x, y = spot
    page[y : y + h, x : x + w] = im
    uv[i] = [x / SZ, y / SZ, w / SZ, h / SZ]
    log.append(
        f"{names2[int(F[i, 6])][:14]} {L:.0f}x{F[i, 5] - F[i, 4]:.0f} m {100 * part:.0f}% depth {path.min():.1f}..{path.max():.1f} top {top:.0f} storey {per:.1f}"
    )
t1 = time.time()
dr = cam[-1, :2] - cam[0, :2]
LL = np.linalg.norm(dr)
dr /= LL
sd = np.array([-dr[1], dr[0]])
org = cam[0, :2] - dr * 14 - sd * 22
GL, GW, GP = LL + 28, 44, 26
gw, gh = int(GL * GP), int(GW * GP)
yy, xx = np.mgrid[0:gh, 0:gw]
pt = org + (xx.reshape(-1, 1) + 0.5) / GP * dr + (yy.reshape(-1, 1) + 0.5) / GP * sd
ij = ((pt + 140) / 0.5).astype(int).clip(0, 559)
from scipy.ndimage import map_coordinates

gz = map_coordinates(g, ((pt + 140) / 0.5 - 0.5).T[::-1], order=1, mode="nearest")
P = tt(np.c_[pt, gz])
free = torch.from_numpy(~solid[ij[:, 1], ij[:, 0]]).to(dev)
road = torch.zeros(len(P), 4, device=dev)
up = tt([0, 0, 1])
one = {v: torch.ones(1, device=dev) for v in range(V)}
for q in range(0, len(P), 400000):
    c, have, _ = mix(P[q : q + 400000], up, range(V), roadok, one, 0.12, 0.115, 13)
    road[q : q + 400000] = torch.cat([c, ((have >= 1) & free[q : q + 400000]).float()[:, None]], 1)
rd = road.view(gh, gw, 4)
al = rd[..., 3][None, None]
soft = I.avg_pool2d(1 - I.max_pool2d(1 - al, 15, 1, 7), 15, 1, 7, count_include_pad=False)[0, 0]
street = (torch.cat([rd[..., :3], soft[..., None]], 2).clamp(0, 1) * 255).byte().cpu().numpy()
t2 = time.time()


def pack(a, q):
    b = io.BytesIO()
    Image.fromarray(a).save(b, "WEBP", quality=q, method=2, exact=True)
    return "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()


f16 = lambda a: base64.b64encode(np.asarray(a, "<f4").tobytes()).decode()
page = page[: min(SZ, shelf[1] + shelf[2] + 8)]
uv[:, 1] *= SZ / len(page)
uv[:, 3] *= SZ / len(page)
json.dump(
    {
        "own": sorted({int(z["ids"][int(b)]) for b, u, p in zip(F[:, 6], uv[:, 0], ln) if u >= 0}),
        "faces": f16(np.c_[F, uv, mean, np.where(uv[:, 0] >= 0, np.minimum(F[:, 5], F[:, 4] + 23) - F[:, 4], 0), tops]),
        "tri": f16(tri),
        "n": 560,
        "s": 0.5,
        "ground": f16(g),
        "solid": base64.b64encode(np.packbits(solid)).decode(),
        "cam": z["C"].round(3).tolist(),
        "ahead": z["W"][:, 2].round(4).tolist(),
        "street": {"o": org.tolist(), "d": dr.tolist(), "l": GL, "w": GW},
        "wall": pack(page, 86),
        "road": pack(street, 86),
        "air": "data:image/jpeg;base64," + base64.b64encode(open(photo, "rb").read()).decode(),
    },
    open(out, "w"),
)
Image.fromarray(page).convert("RGB").resize((SZ // 2, len(page) // 2)).save(WORKSHOP / "bank/walls.png")
Image.fromarray(street).convert("RGB").save(WORKSHOP / "bank/road.png")
print(
    f"walls {t1 - t0:.1f} s, road {t2 - t1:.1f} s, whole {time.time() - t0:.1f} s;",
    len(pick),
    "walls near the ride, painted",
    int((uv[:, 0] >= 0).sum()),
    "page",
    page.shape,
)
print("\n".join(log))
