import functools

from rule import (
    F,
    K,
    R,
    at,
    cv2,
    flat,
    fronts,
    gain,
    high,
    home,
    json,
    level,
    mid,
    names,
    np,
    pathlib,
    ray,
    shapely,
    sys,
    t,
    top,
    wide,
    world,
)
from rule import h as H
from rule import w as W

FINE, REACH, BEST = 0.04, 32, 5
out = pathlib.Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
held = {str(q)[:-4] for q in json.loads((home / "views.json").read_text())["held"]}
use = [i for i, n in enumerate(names) if n[:-4] not in held]
assert len(held) == 8 and len(use) == len(names) - 8
zone = shapely.box(*(at[:, :2].min(0) + mid[:2] - 420), *(at[:, :2].max(0) + mid[:2] + 420))
own = []
for e in world()[0]:
    if e[1].intersects(zone):
        a, b, c, d = e[1].bounds
        x, y = [q.ravel() for q in np.meshgrid(np.arange(a, c, 2) + 0.7, np.arange(b, d, 2) + 0.7)]
        if shapely.contains_xy(e[1], x, y).any():
            for p in getattr(e[1], "geoms", [e[1]]):
                own += [(e[0], 1 if p.exterior.is_ccw else -1)] * (len(p.exterior.coords) - 1)
assert len(own) == len(F)


@functools.lru_cache(60)
def photo(i):
    m = cv2.imread(str(flat / "images" / names[i])).astype(np.float32) * np.float32(np.exp(np.mean(gain) - gain[i]))
    keep, what = [cv2.imread(str(flat / "keep" / f"{names[i][:-4]}{q}.png"), 0) for q in ("", "_what")]
    good = (cv2.resize(keep, (wide, high), interpolation=0) == 1) & (
        cv2.resize(what, (wide, high), interpolation=0) == 2
    )
    return m, cv2.erode(good.astype(np.uint8), np.ones((9, 9))).astype(np.float32)


@functools.lru_cache(None)
def seen(i):
    return fronts(at[i], ray @ R[i])[0].astype(np.float32)


def look(i, P, n):
    c = P @ R[i].T + t[i]
    z = np.maximum(c[..., 2], 0.05)
    x, y = (
        (c[..., 0] / z * K[0, 0] + K[0, 2]).astype(np.float32),
        (c[..., 1] / z * K[1, 1] + K[1, 2]).astype(np.float32),
    )
    ok = (c[..., 2] > 0.5) & (x > 8) & (y > 8) & (x < wide - 8) & (y < high - 8)
    m, good = photo(i)
    far = cv2.remap(
        seen(i), (x * W / wide).astype(np.float32), (y * H / high).astype(np.float32), cv2.INTER_NEAREST, borderValue=0
    )
    ok &= (cv2.remap(good, x, y, cv2.INTER_NEAREST) > 0) & (far > c[..., 2] - 1.2)
    back = at[i] - P
    away = np.linalg.norm(back, axis=-1)
    return (
        cv2.remap(m, x, y, cv2.INTER_AREA if away.min() > 15 else cv2.INTER_LINEAR),
        ok,
        np.maximum(back @ n, 0) / away**2,
    )


def grid(a, b, n, z0, z1, step, off):
    long = np.linalg.norm(b - a)
    s, r = np.meshgrid(
        (np.arange(int(long / step)) + 0.5) * step / long, z1 - (np.arange(int((z1 - z0) / step)) + 0.5) * step
    )
    P = np.stack([a[0] + (b - a)[0] * s, a[1] + (b - a)[1] * s, r], -1)
    return P + n * off


def grey(m):
    g = cv2.cvtColor(m, cv2.COLOR_BGR2GRAY)
    return g - cv2.GaussianBlur(g, (0, 0), 6)


def alike(shots):
    got = []
    ga, oka = grey(shots[0][0]), shots[0][1]
    for m, ok, _ in shots[1:]:
        both = oka & ok
        if both.sum() < 400:
            continue
        x, y = ga[both], grey(m)[both]
        got.append(float((x * y).mean() / (x.std() * y.std() + 1e-3)))
    return (float(np.mean(got)), len(got)) if got else (-1.0, 0)


made, path = [], np.load(home / "path.npy")[:, :2] - mid[:2]
line = shapely.LineString(path)
order = [
    q
    for q in range(len(F))
    if np.linalg.norm(F[q, 1] - F[q, 0]) > 2.5 and line.distance(shapely.LineString(F[q])) < REACH
]
for q in order:
    a, b = F[q] if own[q][1] > 0 else F[q][::-1]
    long = np.linalg.norm(b - a)
    n = np.array([(b - a)[1], -(b - a)[0], 0]) / long
    ends = np.array([a, b]) + n[:2] * 0.4 + mid[:2]
    z0, z1 = float(level(ends[:, 0], ends[:, 1]).min() - mid[2]), min(float(top[q]), 24.0)
    if z1 - z0 < 2.5:
        continue
    P = grid(a, b, n, z0, z1, 0.15, 0)
    if min(P.shape[:2]) < 8:
        continue
    worth = []
    for i in use:
        gap = at[i, :2] - (a + b) / 2
        if gap @ n[:2] < 1 or np.hypot(*gap) > 60 + long / 2:
            continue
        m, ok, g = look(i, P, n)
        if ok.mean() > 0.08:
            worth.append((float((g * ok).sum()), i))
    worth = [i for _, i in sorted(worth, reverse=True)[:24]]
    if len(worth) < 3:
        made.append(
            {"wall": q, "own": own[q][0], "long": round(float(long), 1), "why": "seen by fewer than three photos"}
        )
        continue
    tries = [
        (*alike([look(i, grid(a, b, n, z0, z1, 0.08, off), n) for i in worth[:7]]), off)
        for off in np.arange(-2, 2.01, 0.2)
    ]
    near = max(tries)[2]
    tries += [
        (*alike([look(i, grid(a, b, n, z0, z1, 0.05, off), n) for i in worth[:7]]), off)
        for off in (near - 0.1, near + 0.1)
    ]
    same, count, off = max(tries)
    P = grid(a, b, n, z0, z1, FINE, off)
    shots = [look(i, P, n) for i in worth]
    g = np.stack([s[2] * s[1] for s in shots]).astype(np.float32)
    pick = np.argsort(-g, axis=0)[:BEST]
    c = np.take_along_axis(np.stack([s[0] for s in shots]), pick[..., None], 0)
    g = np.take_along_axis(g, pick, 0)
    c[g <= 0] = np.nan
    with np.errstate(all="ignore"):
        middle = np.nanmedian(c, 0)
    fit = g**2 * np.exp(-((np.nan_to_num(np.abs(c - middle).mean(-1)) / 22) ** 2))
    pic = np.nansum(np.nan_to_num(c) * fit[..., None], 0) / np.maximum(fit.sum(0), 1e-12)[..., None]
    full = (fit.sum(0) > 0) & ((g > 0).sum(0) >= 2)
    pic = np.dstack([np.clip(pic, 0, 255), full * 255]).astype(np.uint8)
    file = f"{own[q][0]}_{q}.webp"
    cv2.imwrite(str(out / file), pic, [cv2.IMWRITE_WEBP_QUALITY, 88])
    made.append(
        {
            "wall": q,
            "own": own[q][0],
            "long": round(float(long), 1),
            "tall": round(z1 - z0, 1),
            "same": round(same, 2),
            "pairs": count,
            "off": round(float(off), 1),
            "cover": round(float(full.mean()), 2),
            "photos": [names[i][:-4] for i in worth],
            "ax": round(float(a[0] + mid[0]), 2),
            "ay": round(float(a[1] + mid[1]), 2),
            "bx": round(float(b[0] + mid[0]), 2),
            "by": round(float(b[1] + mid[1]), 2),
            "z0": round(z0 + mid[2], 2),
            "z1": round(z1 + mid[2], 2),
            "file": file,
        }
    )
    print({x: made[-1][x] for x in ("wall", "own", "long", "tall", "same", "pairs", "off", "cover")}, flush=True)
(out / "walls.json").write_text(json.dumps(made))
print(
    len(order),
    "walls near the path;",
    sum("file" in m for m in made),
    "painted;",
    sum("why" in m for m in made),
    "seen by too few",
)
