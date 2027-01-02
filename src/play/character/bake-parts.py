"""The parts that he is put together from: a head, its face alone, a top and trousers of each person of the library.
Run: uv run --with pillow --with numpy python src/play/character/bake-parts.py <folder of the people> <folder for the pictures and raw shapes> [person ...]
Afterwards src/play/character/bake-parts.ts packs the shapes. The rules of putting them together are in appearance-recipe.ts, mesh-joining.ts, skin-tones.ts and texture-painting.ts."""

import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

SOURCE, OUT, *ONLY = sys.argv[1:]
RULES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "parts.json")))
NAME = RULES["files"]
IDS = [f[:-5] for f in sorted(os.listdir(f"{SOURCE}/bound")) if "_Adult_" in f and f[:-5] not in RULES["left"]]
KEPT = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../life/people/frame.json")))[
    "bones"
]
T, FINE, GRID, NEAR = 768, 1024, RULES["grid"], 256
FRINGE, BEARD, DONOR = (
    set(RULES["fringe"]),
    set(RULES["beards"]) | {"Male_Adult_15"},
    {"F": "Female_Adult_13", "M": "Male_Adult_02"},
)
UNMARKED = {"Male_Adult_14": 0.42, "Male_Adult_01": 0.245}
BLIND = {
    "Female_Adult_05": (53.0, 0),
    "Female_Adult_14": (55.5, 0),
    "Male_Adult_02": (61.0, 0),
    "Male_Adult_12": (61.0, 0),
    "Male_Adult_04": (0, 1),
    "Male_Adult_14": (0, 1),
    "Male_Adult_01": (0, 1),
}
LONG = {"Female_Adult_08"}
HANGS = set(RULES["hangs"])
STUBBLE = {"Male_Adult_08"}
SHADED = {"Female_Adult_08": 0.62, "Female_Adult_15": 0.7, "Female_Adult_03": 0.86}
BALD = {"Male_Adult_03", "Male_Adult_13", "Male_Adult_14"}
"""Hair as light as the skin: below the hairline of the nape nothing is hair."""
FAIR = {"Female_Adult_01", "Female_Adult_13", "Female_Adult_17", "Male_Adult_16"}
"""A name on the breast of a jacket, painted over."""
LABEL = {"Male_Adult_17": (0.518, 0.564, 0.497, 0.522)}
VEST = "Male_Adult_07"
"""Whose hair is under cloth: all of it, or the crown. Their clothes are one piece from the neck to the feet, and they came after the middle of all heads was taken."""
COVERS = RULES["covers"]
"""Her dress is open down to the breast, for her scarf lies over it: cloth-sewing.ts closes it, and the neck above it is the one of this body."""
THROAT = {"Female_Adult_06": "Female_Adult_08"}
LUM = np.array([0.3, 0.59, 0.11])
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
linear = lambda c: np.where(c <= 0.04045, c / 12.92, ((np.maximum(c, 0.04045) + 0.055) / 1.055) ** 2.4)
coded = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 0.0031308) ** (1 / 2.4) - 0.055)
V, U = (np.mgrid[0:T, 0:T] + 0.5) / T
oval = lambda cu, cv, ru, rv, u=U, v=V: np.sqrt(((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2)
cut_at = lambda hers, u: RULES["cut"][0 if hers else 1] + RULES["cut"][2] * smooth(0.12, 0.42, 1 - 2 * np.abs(u - 0.5))
EYES = lambda v, ru, rv: 1 - smooth(0.85, 1.1, np.minimum(oval(0.431, v, ru, rv), oval(0.569, v, ru, rv)))
CORE = 1 - smooth(0.8, 1.0, oval(0.5, 0.365, 0.125, 0.135))
known, heads, bodies = {}, {}, {}


def load(i):
    if i not in known:
        d = json.load(open(f"{SOURCE}/bound/{i}.json"))
        near = []
        for q in range(len(d["bones"])):
            while q >= 0 and d["bones"][q] not in KEPT:
                q = d["parents"][q]
            near.append(KEPT.index(d["bones"][q]) if q >= 0 else 0)
        out = {}
        for p in d["parts"]:
            b, w = np.array(near)[np.array(p["bones"])], np.array(p["weights"], float)
            j, s = np.zeros((len(b), 4), int), np.zeros((len(b), 4))
            for k in range(len(b)):
                sums = {}
                for x, y in zip(b[k], w[k]):
                    sums[x] = sums.get(x, 0) + y
                for q, (x, y) in enumerate(sorted(sums.items(), key=lambda e: -e[1])[:3]):
                    j[k, q], s[k, q] = (x, y) if y > 0 else (0, 0)
            out[p["slot"].split("_")[1]] = {
                "slot": p["slot"],
                "v": np.array(p["v"], float)[:, [0, 2, 1]],
                "n": np.array(p["n"], float)[:, [0, 2, 1]],
                "uv": np.clip(np.array(p["uv"], float), 0.001, 0.999),
                "t": np.array(p["t"]),
                "j": j,
                "w": s / s.sum(1, keepdims=True),
            }
        known[i] = out
    return known[i]


def picture(slot, size, kind="color"):
    for e in ("jpg", "png"):
        f = f"{SOURCE}/extras/{slot}_{kind}.{e}"
        if os.path.exists(f):
            im = Image.open(f)
            return (
                np.asarray(
                    im.convert("RGBA" if im.mode == "RGBA" else "RGB").resize((size, size), Image.LANCZOS)
                ).astype(np.float64)
                / 255
            )


def raster(size, xy, t, attrs):
    """Fills triangles in a picture: xy in pixels, attrs per corner."""
    out, hit = np.zeros((size, size, attrs.shape[1])), np.zeros((size, size), bool)
    P, A = xy[t], attrs[t]
    lo, hi = np.floor(P.min(1)).astype(int), np.ceil(P.max(1)).astype(int)
    d = (P[:, 1, 0] - P[:, 0, 0]) * (P[:, 2, 1] - P[:, 0, 1]) - (P[:, 2, 0] - P[:, 0, 0]) * (P[:, 1, 1] - P[:, 0, 1])
    for k in np.where(np.abs(d) > 1e-9)[0]:
        x0, y0, x1, y1 = max(lo[k, 0], 0), max(lo[k, 1], 0), min(hi[k, 0], size - 1), min(hi[k, 1], size - 1)
        if x1 < x0 or y1 < y0:
            continue
        gx, gy, (a, b, c) = np.arange(x0, x1 + 1) + 0.5, (np.arange(y0, y1 + 1) + 0.5)[:, None], P[k]
        w1 = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / d[k]
        w2 = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / d[k]
        m = (1 - w1 - w2 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        v = (1 - w1 - w2)[..., None] * A[k, 0] + w1[..., None] * A[k, 1] + w2[..., None] * A[k, 2]
        out[y0 : y1 + 1, x0 : x1 + 1][m] = v[m]
        hit[y0 : y1 + 1, x0 : x1 + 1] |= m
    return out, hit


def soft(x, sigma):
    """A blur that takes numbers of any size, with the rim repeated."""
    n = max(1, int(sigma * 3))
    g = np.exp(-0.5 * (np.arange(-n, n + 1) / sigma) ** 2)
    g /= g.sum()
    for axis in (0, 1):
        pad = np.pad(x, [(n, n) if a == axis else (0, 0) for a in range(x.ndim)], "edge")
        x = np.apply_along_axis(lambda r: np.convolve(r, g, "valid"), axis, pad)
    return x


def filled(x, known_, sigmas=(3, 8, 20, 50, 120)):
    """What is known, and round it what its surroundings are like."""
    out, w = x * known_[..., None], known_.astype(float)
    for s in sigmas:
        share = soft(w, s)
        near = soft(out * w[..., None], s) / np.maximum(share, 1e-6)[..., None]
        new = (w < 0.999) & (share > 1e-3)
        out = np.where(new[..., None], out * w[..., None] + near * (1 - w[..., None]), out)
        w = np.where(new, 1.0, w)
    return out


def grown(mask, n):
    im = Image.fromarray((mask * 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.MaxFilter(n) if n > 0 else ImageFilter.MinFilter(-n))) > 127


def sized(x, size):
    a = np.asarray(x, float)
    if a.ndim == 2:
        return np.asarray(
            Image.fromarray(a.astype(np.float32)).resize(
                (size, size) if isinstance(size, int) else size, Image.BILINEAR
            )
        ).astype(float)
    return np.stack([sized(a[..., q], size) for q in range(a.shape[-1])], -1)


def bits(h):
    up = np.arange(len(h["v"]))

    def find(a):
        while up[a] != a:
            up[a] = up[up[a]]
            a = up[a]
        return a

    for a, b, c in h["t"]:
        a, b, c = find(a), find(b), find(c)
        up[b] = up[find(c)] = a
    return np.array([find(x) for x in range(len(up))])


def head(i):
    """The skin of a head, where its hair is, and where the head has skin at all."""
    if i in heads:
        return heads[i]
    h = load(i)["head"]
    p = linear(picture(h["slot"], T)[..., :3])
    if COVERS.get(i) == "all":
        return scarfed(i, h, p)
    cheek = (np.abs(U - 0.5) > 0.035) & (np.abs(U - 0.5) < 0.085) & (V > 0.355) & (V < 0.40)
    s = np.median(p[cheek], 0)
    island = bits(h)
    main = island == island[np.argmin(((h["uv"] - [0.5, 0.42]) ** 2).sum(1))]
    tri = h["t"][main[h["t"][:, 0]]]
    at, cov = raster(NEAR, h["uv"] * NEAR, tri, np.concatenate([h["v"], h["n"]], 1))
    crown = (V < 0.13) & (V > 0.03) & (np.abs(U - 0.5) < 0.42) & (np.abs(U - 0.5) > 0.12)
    if i in BALD:
        crown = (V > 0.16) & (V < 0.28) & (np.abs(U - 0.5) > 0.25) & (np.abs(U - 0.5) < 0.42)
    if i in COVERS:
        crown = (V > 0.24) & (V < 0.4) & (np.abs(U - 0.5) > 0.32) & (np.abs(U - 0.5) < 0.48)
    q = p[crown]
    tint = np.median(q[q.sum(1) > 0.004], 0)
    ls, lh, lp = np.log(s + 0.004), np.log(tint + 0.004), np.log(p + 0.004)
    d = lh - ls
    t = ((lp - ls) * d).sum(-1) / max((d * d).sum(), 0.05)
    t = soft(t, 4) if i == "Male_Adult_03" else t
    fair = tint @ LUM > 0.45 * (s @ LUM)
    throat = smooth(0.41, 0.45, V) * (1 - smooth(0.17, 0.24, np.abs(U - 0.5) + 0.25 * np.maximum(0, V - 0.55)))
    ears = 1 - smooth(0.85, 1.1, np.minimum(oval(0.225, 0.385, 0.05, 0.075), oval(0.775, 0.385, 0.05, 0.075)))
    face = oval(0.5, 0.36, 0.165, 0.19)
    hair = smooth(0.25, 0.6, t) if fair else smooth(0.38, 0.72, t)
    hair = np.maximum(
        hair, smooth(0.18, 0.5, t) * smooth(1.05, 1.2, face) * (1 - smooth(0.40, 0.45, V)) * (i not in BALD)
    )
    hair *= (1 - throat) * (1 - ears * (1 - smooth(0.75, 1.0, t) * (not fair)))
    if i == "Male_Adult_03":
        hair = np.maximum(
            hair, smooth(0.15, 0.18, np.abs(U - 0.5)) * smooth(0.04, 0.10, V) * (1 - ears) * (1 - smooth(0.31, 0.36, V))
        )
    if fair and i not in BALD:
        wide = soft(np.clip(hair, 0, 1), 9)
        hair = np.maximum(hair, smooth(0.3, 0.5, wide) * (1 - throat) * (1 - ears) * smooth(1.05, 1.35, face))
        hair = np.maximum(hair, (1 - smooth(0.18, 0.24, V)) * smooth(1.08, 1.4, face))
        hair *= 1 - smooth(0.29, 0.32, V) * (1 - smooth(0.17, 0.22, np.abs(U - 0.5))) * (1 - smooth(0.44, 0.48, V))
    hair *= 1 - (EYES(0.279, 0.055, 0.026) if i in FRINGE and i[0] == "F" else EYES(0.266, 0.066, 0.042))
    _, land = raster(T, h["uv"] * T, tri, np.ones((len(h["v"]), 1)))
    low = (U < 0.36) & (V > 0.62)
    hair = np.where(~land & ~low, 1, hair)
    heads[i] = {
        "p": p,
        "s": s,
        "tint": tint,
        "hair": np.clip(hair, 0, 1),
        "main": main,
        "at": at,
        "cov": cov,
        "land": land,
        "fair": fair,
    }
    return heads[i]


def scarfed(i, h, p):
    """A head of which only the face is there. What the scarf hides is skin like the rest."""
    main = bits(h) == bits(h)[np.argmin(((h["uv"] - [0.5, 0.42]) ** 2).sum(1))]
    tri = h["t"][main[h["t"][:, 0]]]
    at, cov = raster(NEAR, h["uv"] * NEAR, tri, np.concatenate([h["v"], h["n"]], 1))
    land = raster(T, h["uv"] * T, tri, np.ones((len(h["v"]), 1)))[1]
    s = np.median(p[(np.abs(U - 0.5) > 0.035) & (np.abs(U - 0.5) < 0.085) & (V > 0.355) & (V < 0.40)], 0)
    heads[i] = {
        "p": filled(p, grown(land, -5).astype(float), (2, 5, 12, 30, 80, 200)),
        "s": s,
        "tint": s,
        "hair": np.zeros((T, T)),
        "main": main,
        "at": at,
        "cov": cov,
        "land": np.ones((T, T), bool),
        "skin": land,
        "fair": False,
    }
    return heads[i]


def under_cloth(i):
    """The triangles of a scarf or a cap: everything beside the skin that is not an eye or the mouth."""
    own = load(i)["head"]
    apart = own["t"][~head(i)["main"][own["t"][:, 0]]]
    return apart[~seeing(i)[apart[:, 0]]]


def wound(i, size=T):
    """Where on the picture of a head that cloth is."""
    own = load(i)["head"]
    return raster(size, own["uv"] * size, under_cloth(i), np.ones((len(own["v"]), 1)))[1]


def nape(i):
    """Skin under the hair that hides it: as light as the side of the neck, with its own grain where there is any. Heads of long hair have no nape at all and borrow one."""
    h, cut = head(i), cut_at(i[0] == "F", U)
    bare = (1 - h["hair"]) * h["land"] * (V > 0.40) * (V < 0.80)
    side = (np.abs(U - 0.5) > 0.08) & (np.abs(U - 0.5) < 0.2) & (V > cut) & (V < cut + 0.07) & (bare > 0.9)
    aim = np.median(h["p"][side], 0)
    free = smooth(0.55, 0.95, bare) * grown(bare > 0.5, -9)
    share = soft(free, 14)
    low = soft(h["p"] * free[..., None], 14) / np.maximum(share, 1e-3)[..., None]
    even = h["p"] * np.clip(aim / np.maximum(low, 1e-3), 0.6, 3)
    much = (free * smooth(0.05, 0.4, share) * (1 if i not in LONG else 1 - smooth(0.25, 0.32, np.abs(U - 0.5))))[
        ..., None
    ]
    return aim * (1 - much) + even * much, smooth(0.42, 0.45, V) * smooth(0.16, 0.22, np.abs(U - 0.5))


def whole(i):
    """The head with all of its neck: triangles of another where it has none, moved to where its own would lie."""
    h, d = head(i), head(DONOR[i[0]])
    own, lent = load(i)["head"], load(DONOR[i[0]])["head"]
    out = {k: own[k].copy() for k in ("v", "n", "uv", "j", "w")}
    out["t"], out["main"] = own["t"].copy(), h["main"].copy()
    has = grown(h["cov"], -15)
    if i == DONOR[i[0]]:
        return out
    mid = lent["uv"][lent["t"]].mean(1)
    px = np.clip((mid * NEAR).astype(int), 0, NEAR - 1)
    take = (
        d["main"][lent["t"][:, 0]]
        & (mid[:, 1] > 0.42)
        & (np.abs(mid[:, 0] - 0.5) > 0.18)
        & ~has[px[:, 1], px[:, 0]]
        & (mid[:, 1] < 0.66)
    )
    if take.sum() < 12:
        return out
    off, way = [MAPS[i][q] - MAPS[DONOR[i[0]]][q] for q in (0, 1)]
    use = np.unique(lent["t"][take])
    move = sample(off, lent["uv"][use])
    look = lent["n"][use] + sample(way, lent["uv"][use])
    look /= np.linalg.norm(look, axis=1, keepdims=True)
    base = len(out["v"])
    spot = np.zeros(len(lent["v"]), int)
    spot[use] = base + np.arange(len(use))
    for k, add in (
        ("v", lent["v"][use] + move - (1.0 if i in HANGS else 0.1) * look),
        ("n", look),
        ("uv", lent["uv"][use]),
        ("j", lent["j"][use]),
        ("w", lent["w"][use]),
    ):
        out[k] = np.concatenate([out[k], add])
    out["main"] = np.concatenate([out["main"], np.ones(len(use), bool)])
    out["t"] = np.concatenate([out["t"], spot[lent["t"][take]]])
    print("  borrows", take.sum(), "triangles of a nape")
    return out


def sample(m, uv):
    n = m.shape[0]
    x, y = np.clip(uv[:, 0] * (n - 1), 0, n - 1.001), np.clip(uv[:, 1] * (n - 1), 0, n - 1.001)
    i, j = x.astype(int), y.astype(int)
    a, b = (x - i)[:, None], (y - j)[:, None]
    return (m[j, i] * (1 - a) + m[j, i + 1] * a) * (1 - b) + (m[j + 1, i] * (1 - a) + m[j + 1, i + 1] * a) * b


def maps():
    """Where each spot of the skin of a head lies, and which way it looks, against the middle of all heads of that body, on a grid over the picture."""
    out = {}
    for sex in "FM":
        ids = [i for i in IDS if i[0] == sex]
        cov = np.stack([head(i)["cov"] for i in ids if i not in COVERS])
        mean = (np.stack([head(i)["at"] for i in ids if i not in COVERS]) * cov[..., None]).sum(0) / np.maximum(
            cov.sum(0), 1
        )[..., None]
        for i in ids:
            h = head(i)
            d = h["at"] - mean
            ok = h["cov"] & (cov.sum(0) > 1) & (np.linalg.norm(d[..., :3], axis=-1) < 1.8)
            full = soft(filled(np.where(ok[..., None], d, 0), ok.astype(float), (2, 5, 12, 30, 80)), 1.2)
            grid = (np.arange(GRID) / (GRID - 1))[:, None]
            spots = np.stack(np.meshgrid(grid[:, 0], grid[:, 0]), -1).reshape(-1, 2)
            at = np.clip(spots * NEAR - 0.5, 0, NEAR - 1.001) / (NEAR - 1)
            both = sample(full, at).reshape(GRID, GRID, 6)
            out[i] = (both[..., :3], both[..., 3:])
    return out


def clipped(m, field):
    """The part of a shape where the field is above zero, cut through the triangles."""
    keys, v = ("v", "n", "uv", "j", "w"), {k: list(m[k]) for k in ("v", "n", "uv", "j", "w")}
    f, made, out = list(field), {}, []

    def between(a, b):
        key = (min(a, b), max(a, b))
        if key not in made:
            s = f[a] / (f[a] - f[b])
            for k in keys:
                v[k].append(v[k][a if s < 0.5 else b] if k in ("j", "w") else v[k][a] * (1 - s) + v[k][b] * s)
            f.append(0.0)
            made[key] = len(f) - 1
        return made[key]

    for tri in m["t"]:
        on = [f[k] >= 0 for k in tri]
        if all(on):
            out.append(tuple(tri))
        elif any(on):
            ring = []
            for a, b, x, y in zip(tri, np.roll(tri, -1), on, on[1:] + on[:1]):
                if x:
                    ring.append(a)
                if x != y:
                    ring.append(between(a, b))
            out += [(ring[0], ring[q], ring[q + 1]) for q in range(1, len(ring) - 1)]
    return dict({k: np.array(v[k]) for k in keys}, t=np.array(out, int).reshape(-1, 3))


def picked(m, tri):
    use = np.unique(tri)
    at = np.zeros(len(m["v"]), int)
    at[use] = np.arange(len(use))
    return dict({k: m[k][use] for k in ("v", "n", "uv", "j", "w")}, t=at[tri])


def between(at):
    """Between the shoulder blades, where the hair of her own picture hangs over bare skin."""
    return (at[:, 1] > 129) & (np.abs(at[:, 0]) < 7) & (at[:, 2] < 0)


def labels(i):
    """What each triangle of a body belongs to: 0 the top, 1 the trousers, 2 the skin and hands above, 3 the legs and shoes."""
    b = load(i)["body"]
    if i in COVERS:
        up, label = bits(b), np.zeros(len(b["t"]), int)
        for q in np.unique(up):
            one, tri = b["v"][up == q], up[b["t"][:, 0]] == q
            label[tri] = (
                2
                if np.abs(one[:, 0]).min() > 50
                else 3
                if one[:, 1].max() < 14
                else 1
                if one[:, 1].max() < 104 and one[:, 1].min() < 12
                else 0
            )
        return label, b["v"][b["t"]].mean(1)
    dye, mid = picture(b["slot"], 512, "dye"), b["uv"][b["t"]].mean(1)
    px = np.clip((mid * 512).astype(int), 0, 511)
    d, at = dye[px[:, 1], px[:, 0]], b["v"][b["t"]].mean(1)
    red, arm = (d[:, 0] > 0.25) & (d[:, 0] >= d[:, 1]), np.abs(at[:, 0]) > 26
    green = (d[:, 1] > 0.25) & ~red
    torso, side = (np.abs(at[:, 0]) < 26) & (at[:, 1] > 70) & (at[:, 1] < 118), np.abs(mid[:, 0] - 0.5)
    corner = (
        (side > 0.19) & (mid[:, 1] < UNMARKED.get(i, 0.42) if i == "Male_Adult_01" else mid[:, 1] < 0.42)
        if i[0] == "M"
        else (side > 0.17) & (mid[:, 1] > 0.53)
    )
    red, green = np.where(torso, ~corner & (side < 0.3), red), np.where(torso, corner | (side >= 0.3), green)
    if i in UNMARKED:
        green = green | (corner & (at[:, 1] <= 70))
    label, far, piece = (
        np.where(red & (at[:, 1] > 60), 0, np.where(green & ~arm, 1, np.where((at[:, 1] > 98) | arm, 2, 3))),
        np.abs(b["v"][b["t"]][:, :, 0]),
        bits(b)[b["t"][:, 0]],
    )
    for k in np.unique(piece[arm]):
        one = piece == k
        if (
            far[one].min() < 30
            and far[one].max() > 45
            and (i in BLIND and BLIND[i][0] or (label[one & arm] == 0).mean() > 0.5)
        ):
            label[one & arm] = 0
    for k in [] if i in RULES["bare"] else np.unique(piece[label == 1]):
        one = piece == k
        if (label[one] == 1).mean() > 0.5 and at[one, 1].max() > 80 and at[one, 1].min() < 12:
            label[one] = 1
    if i in HANGS:
        label[between(at)] = 2
    return label, at


def seeing(i):
    """The corners of the eyes and the mouth."""
    own, hers = load(i)["head"], i[0] == "F"
    if i in COVERS:
        out, up = np.zeros(len(own["v"]), bool), bits(own)
        for q in np.unique(up[~head(i)["main"]]):
            one = own["v"][up == q]
            out[up == q] = (
                np.abs(one[:, 0]).max() < 5.2
                and one[:, 2].min() > -1.5
                and one[:, 1].min() > 153
                and one[:, 1].max() < 171
            )
        return out
    y, uv = own["v"][:, 1], own["uv"]
    return (
        ~head(i)["main"]
        & (own["v"][:, 2] > 1)
        & (y > (148 if hers else 154))
        & (y < (168 if hers else 175))
        & (uv[:, 0] < 0.36)
        & (uv[:, 1] > 0.62)
    )


def followed(m, i, free):
    """Eyes and mouth move with the face round them: the spot of the skin that each of them goes by."""
    own, loose = load(i)["head"], seeing(i)
    up, uv = bits(own), own["uv"]
    near = np.where(head(i)["main"] & (oval(0.5, 0.355, 0.165, 0.185, uv[:, 0], uv[:, 1]) < 0.95))[0]
    to = np.zeros((len(m["v"]), 2))
    for q in np.unique(up[loose]):
        one = np.where(loose & (up == q))[0]
        close = near[np.argsort(((own["v"][near] - own["v"][one].mean(0)) ** 2).sum(1))[:24]]
        to[one] = uv[close].mean(0)
    return to[np.unique(free)]


def faded(shape, i):
    """How far down the neck a spot lies, from the cut to the end of the skin: up there it follows the head, below the body."""
    u, v = shape["uv"].T
    cov = head(i)["cov"]
    last = np.array([(np.where(c)[0].max(initial=0) + 1) / NEAR for c in cov.T])
    cut = cut_at(i[0] == "F", u)
    room = np.clip(np.interp(u, (np.arange(NEAR) + 0.5) / NEAR, last) - cut, 0.02, 0.10)
    return np.stack([np.clip((v - cut) / room, 0, 1), np.zeros(len(u))], 1)


def cloth(i):
    """The picture of a body, how much of a spot is cloth of the top (above the middle grey) or of the trousers (below it), and how much is skin."""
    b, (label, at) = load(i)["body"], labels(i)
    p, dye = linear(picture(b["slot"], FINE)[..., :3]), picture(b["slot"], FINE, "dye")
    v, u = (np.mgrid[0:FINE, 0:FINE] + 0.5) / FINE
    if i in LABEL:
        a, b_, c, d_ = LABEL[i]
        there = (u > a) & (u < b_) & (v > c) & (v < d_)
        p[there] = np.median(p[there], 0)
    dye[..., 1] = np.maximum(dye[..., 1], ((v < UNMARKED.get(i, 0)) & (np.abs(u - 0.5) > 0.2)).astype(float))
    area = lambda sel, n=5: grown(raster(FINE, b["uv"] * FINE, b["t"][sel], np.ones((len(b["v"]), 1)))[1], n)
    if i in HANGS:
        dye[area(between(at), 3)] = 0
    if i in SHADED:
        near = area(
            (at[:, 1] > 118)
            & (np.abs(at[:, 0]) < 17)
            & (label == (2 if i in HANGS else 0))
            & ((at[:, 2] < 0) | (i not in HANGS)),
            7,
        )
        value = soft((p @ LUM), 4)
        lit = np.median(value[near & (value > np.quantile(value[near], 0.6))])
        dark = near & (value < SHADED[i] * lit)
        zone, lift = soft(grown(dark, 31).astype(float), 6), np.clip(lit / np.maximum(value, 1e-3), 1, 4)
        if i in HANGS:
            bare, zone = (
                np.median(p[near & (value > lit * 0.95)], 0),
                zone * (1 - soft(grown(area(label == 0, 1), 3).astype(float), 1)),
            )
            p = p * (1 - zone[..., None]) + zone[..., None] * bare * np.clip(p / np.maximum(soft(p, 6), 1e-3), 0.8, 1.2)
        else:
            p = p * (1 + (lift - 1) * zone)[..., None]
        print("  hair shadow on the top taken away, times", round(float(np.median(lift[dark])), 2))
    hand = raster(FINE, b["uv"] * FINE, b["t"][np.abs(b["v"][b["t"]][:, :, 0]).min(1) > 54], np.ones((len(b["v"]), 1)))[
        1
    ]
    q = p[hand]
    s = np.median(q[q[:, 0] > q[:, 2] * 1.25], 0)
    d = np.log(p + 0.004) - np.log(s + 0.004)
    light = d.mean(-1)
    hue = np.linalg.norm(d - light[..., None], axis=-1)
    free = 1 - smooth(0.05, 0.3, dye[..., :3].max(-1))
    if i[0] == "F":
        free = np.where((np.abs(u - 0.5) < 0.12) & (v > 0.28) & (v < 0.56) & (hue < 0.2), 1, free)
    if i in RULES["bare"]:
        free = np.where(area((label == 3) & (at[:, 1] > 6), 13) & (hue < 0.24), 1, free)
    skin = free * (1 - smooth(0.34, 0.55, hue)) * (1 - smooth(1.3, 1.9, np.abs(light)))
    across = np.abs(at[:, 0])
    if i[0] == "M":
        legs = (label == 3) & (i in RULES["bare"])
        skin = skin * ~area((across < 26) & (at[:, 1] < 138) & ~legs | (at[:, 1] < (6 if i in RULES["bare"] else 15)))
    piece = bits(b)[b["t"][:, 0]]
    sleeve = (label == 0) & ((across < 45) | np.isin(piece, np.unique(piece[(label == 0) & (across < 40)])))
    if i in ("Female_Adult_05", "Male_Adult_05"):
        skin = skin * ~area(((label == 0) | (across < 26)) & (at[:, 1] > 60))
    wide, trousers = BLIND.get(i, (0, 0))
    zones = area(sleeve), area(label == 1)
    if i in RULES["bare"]:
        zones = zones[0], zones[1] & ~((skin > 0.5) & area(label == 3, 13))
    if i not in ("Female_Adult_05", "Male_Adult_05"):
        collar = area((at[:, 1] > (126 if i[0] == "F" else 140)) & (across < 17))
        skin = np.maximum(skin, collar * (1 - smooth(0.2, 0.34, hue)) * (1 - smooth(1.0, 1.6, np.abs(light))))
    marked = smooth(0.25, 0.5, dye[..., :2].max(-1))
    if i == "Male_Adult_01":
        marked = np.maximum(marked, grown(grown(marked > 0.5, 31), -31) * (1 - skin))
    marked = np.maximum(marked, area((label == 1) & (at[:, 1] < 18), 3))
    top, low = marked * zones[0], marked * zones[1]
    if wide:
        top = area((label == 0) | (label == 2) & (across < 26)) * (
            1.0 if i == "Male_Adult_02" else 1 - skin * area((at[:, 1] > (126 if i[0] == "F" else 140)) & (across < 14))
        )
    if trousers:
        low = zones[1].astype(float)
    if i == VEST:
        top = top * (1 - smooth(0.35, 0.6, 1 - p.min(-1) / np.maximum(p.max(-1), 1e-3)))
    skin = skin * (1 - np.maximum(top if wide else 0, zones[1]))
    if i in COVERS:
        top, low = area(label == 0).astype(float), area(label == 1).astype(float)
        skin = (
            area(label >= 2)
            * (1 - smooth(0.34, 0.55, hue))
            * (1 - smooth(1.3, 1.9, np.abs(light)))
            * (1 - np.maximum(top, low))
        )
    if i in THROAT:
        """The opening of her dress has cloth too, for what cloth-sewing.ts closes it with."""
        hole = (np.abs(u - 0.5) < 0.2) & (v > 0.36) & (v < 0.76) & ~area(label == 0, -3)
        p, top = (
            np.where(hole[..., None], filled(p, area(label == 0, -3).astype(float), (3, 8, 20, 50)), p),
            np.maximum(top, hole),
        )
    refs = [float(np.median(p[m > 0.5] @ LUM)) if (m > 0.5).sum() > 400 else None for m in (top, low)]
    own = [np.median(p[m > 0.5], 0) if (m > 0.5).sum() > 400 else None for m in (top, low)]
    return {
        "p": p,
        "sign": 0.5 + 0.5 * np.maximum(top, 0) - 0.5 * low * (top < 0.01),
        "skin": skin,
        "s": s,
        "refs": refs,
        "own": own,
        "label": label,
        "at": at,
    }


def patched(b):
    """The back of the grey T-shirt was left open where long hair hides it: cloth from the edge below up to a collar behind the neck."""
    spots, rows, wide = [], 6, 8
    near = lambda p: int(np.argmin(((b["v"] - p) ** 2).sum(1)))
    foot, head_ = (
        [near(p) for p in ((-8.37, 141.06, -13.86), (0, 141.11, -14.16), (8.37, 141.06, -13.86))],
        [near(p) for p in ((-3.98, 146.67, -11.64), (3.98, 146.67, -11.64))],
    )
    for r in range(rows + 2):
        s = min(1, r / rows)
        y, back = 141.06 + 5.7 * s - (0.5 if r > rows else 0), -14.16 + 2.25 * s**1.6 + (0.45 if r > rows else 0)
        x1, side = (
            np.interp(y, (141.06, 145.1, 146.67), (8.37, 5.82, 3.98)),
            np.interp(y, (141.06, 145.1, 146.67), (-13.86, -12.35, -11.64)) + (0.45 if r > rows else 0),
        )
        for c in range(wide + 1):
            q = 2 * c / wide - 1
            spots.append(
                ((x1 + 0.35) * q, y + 1.5 * s * s * (1 - q * q), back + (side + 0.15 - back) * abs(q) ** 2.4, s, q)
            )
    spots = np.array(spots)
    s, q = spots[:, 3], spots[:, 4]
    v = spots[:, :3]
    j, w = np.zeros((len(v), 4), int), np.zeros((len(v), 4))
    for k in range(len(v)):
        sums = {}
        for at, much in (
            (foot[0], (1 - s[k]) * max(0, -q[k])),
            (foot[1], (1 - s[k]) * (1 - abs(q[k]))),
            (foot[2], (1 - s[k]) * max(0, q[k])),
            (head_[0], s[k] * (1 - q[k]) / 2),
            (head_[1], s[k] * (1 + q[k]) / 2),
        ):
            for a, h in zip(b["j"][at], b["w"][at]):
                sums[a] = sums.get(a, 0) + h * much
        for n, (a, h) in enumerate(sorted(sums.items(), key=lambda e: -e[1])[:3]):
            j[k, n], w[k, n] = a, h
    cell = lambda r, c: r * (wide + 1) + c
    tri = np.array(
        [
            t
            for r in range(rows + 1)
            for c in range(wide)
            for t in (
                (cell(r, c), cell(r + 1, c), cell(r, c + 1)),
                (cell(r + 1, c), cell(r + 1, c + 1), cell(r, c + 1)),
            )
        ]
    )
    e = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]])
    if e[:, 2].sum() > 0:
        tri, e = tri[:, [0, 2, 1]], -e
    n = np.zeros_like(v)
    for c in range(3):
        np.add.at(n, tri[:, c], e)
    base = len(b["v"])
    uv = np.stack([0.5 + spots[:, 0] * 0.0068, 0.346 - 0.045 * s], 1)
    more = {
        "v": v,
        "n": n / np.linalg.norm(n, axis=1, keepdims=True),
        "uv": uv,
        "j": j,
        "w": w / w.sum(1, keepdims=True),
        "t": tri + base,
    }
    return dict(b, **{k: np.concatenate([b[k], a]) for k, a in more.items()})


def fringed(m, at, way):
    """The fringe of a scarf is there twice, once for each side, though both sides of a shape are drawn, and is lit as if it stood off. So one side of it stays, lit as the hem of the scarf that it hangs on."""
    out = (way * (at * [1, 0, 1])).sum(1) > 0.5 * np.linalg.norm(at * [1, 0, 1], axis=1)
    nearest = lambda v, among: ((among[None] - v[:, None]) ** 2).sum(-1).argmin(1)
    ends = m["v"][np.unique(m["t"][m["v"][m["t"][:, 0], 1] < 145])]
    ends = ends[m["uv"][np.unique(m["t"][m["v"][m["t"][:, 0], 1] < 145]), 1] % 0.455 < 0.1]
    near = np.exp(-((at[out][None] - ends[nearest(m["v"], ends)][:, None]) ** 2).sum(-1) / 2) @ way[out] + 1e-9
    near[:, 1] = 0.3 * np.linalg.norm(near[:, ::2], axis=1)
    near /= np.linalg.norm(near, axis=1, keepdims=True)
    low = m["v"][:, 1] < 145
    keep = ~low[m["t"][:, 0]] | ((m["n"] * near).sum(1)[m["t"]].mean(1) > 0)
    print("  fringe", int(low[m["t"][:, 0]].sum()), "triangles, of these stay", int((keep & low[m["t"][:, 0]]).sum()))
    return dict(m, n=np.where(low[:, None], near, m["n"]), t=m["t"][keep])


def face(i):
    """The face alone, clean of the hair that hangs into it, and as bright on its darker side as on the other."""
    h = head(i)
    p = h["p"].copy()
    if i in FRINGE:
        over = soft(grown(h["hair"] * (1 - CORE * smooth(0.27, 0.30, V)) > 0.5, 15).astype(float), 5)
        hang = np.maximum(
            np.maximum(h["hair"] * (1 - smooth(0.26, 0.30, V)), over * (1 - smooth(0.27, 0.31, V))),
            1 - smooth(0.235, 0.265, V),
        )
        free = (1 - h["hair"]) * (oval(0.5, 0.36, 0.16, 0.19) < 1)
        low = soft(p * free[..., None], 16) / np.maximum(soft(free, 16), 1e-3)[..., None]
        p = p * np.clip(np.maximum(low, low[:, ::-1]) / np.maximum(low, 1e-3), 1, 1.7)
    else:
        hang = h["hair"] * (1 - smooth(0.26, 0.30, V))
    p = p * (1 - hang[..., None]) + h["s"] * hang[..., None]
    beard = np.zeros((T, T))
    if i in BEARD:
        d = np.log(h["p"] + 0.004) - np.log(h["s"] + 0.004)
        grey = np.linalg.norm(d - d.mean(-1)[..., None], axis=-1)
        jaw = (
            smooth(0.352, 0.366, V)
            * (1 - smooth(0.85, 1.0, oval(0.5, 0.40, 0.17, 0.15)))
            * smooth(0.95, 1.2, oval(0.5, 0.401, 0.052, 0.0165))
            * smooth(0.9, 1.1, oval(0.5, 0.343, 0.05, 0.02))
            * (1 - smooth(0.076, 0.092, np.abs(U - 0.5)) if i == "Male_Adult_17" else 1)
        )
        beard = soft(np.clip(np.maximum(smooth(0.22, 0.6, -d.mean(-1)), smooth(0.12, 0.3, grey)), 0, 1), 1.2) * jaw
    return p, beard


def hair(i):
    """The head as somebody with this hair has it: his own skin with a nape, and where it is hair."""
    h = head(i)
    seen, hidden = nape(i)
    p, matte = h["p"].copy(), h["hair"] * (1 - (CORE if i not in FRINGE else CORE * smooth(0.24, 0.30, V)))
    matte = matte * (1 - smooth(1.0, 0.8, oval(0.5, 0.43, 0.13, 0.075)))
    if i in FAIR:
        matte = matte * (1 - smooth(0.435, 0.455, V) * (V < 0.6))
    if i == "Female_Adult_13":
        matte = np.maximum(
            matte, smooth(0.165, 0.18, np.abs(U - 0.5)) * (1 - smooth(0.29, 0.31, V)) * smooth(0.12, 0.16, V)
        )
    if i in BEARD:
        jaw = smooth(0.355, 0.385, V) * (1 - smooth(0.215, 0.235, np.abs(U - 0.5)))
        p, matte = p * (1 - jaw[..., None]) + h["s"] * jaw[..., None], matte * (1 - jaw)
    own = load(i)["head"]
    apart = own["t"][~h["main"][own["t"][:, 0]]]
    used, locks = [
        grown(raster(T, own["uv"] * T, t, np.ones((len(own["v"]), 1)))[1], 5)
        for t in (apart, apart[~seeing(i)[apart[:, 0]]])
    ]
    locks &= oval(0.5, 0.36, 0.165, 0.19) > 1
    corner = (U < 0.34) & (V > 0.68)
    if i in COVERS:
        cloth_ = grown(wound(i), 11)
        locks = cloth_ if COVERS[i] == "all" else locks & False
    if (locks & corner).sum() > 400:
        print("  hair in the corner of the eyes", (locks & corner).sum())
    mouth = (U < 0.37) & (V > 0.6) & ((locks & corner).sum() <= 400)
    locks &= ~mouth
    gone = np.where(h["land"] | used, 0, 1) * hidden
    gone = np.maximum(gone, soft(grown(gone > 0.5, 9).astype(float), 3) * hidden) * ~used
    if i in HANGS:
        behind = smooth(0.24, 0.30, np.abs(U - 0.5)) * smooth(0.33, 0.37, V)
        gone, matte = gone * (1 - behind), np.maximum(matte, behind * h["land"])
    matte = np.where(
        h["land"] | (locks > 0),
        matte,
        filled(matte[..., None], grown(h["land"], -3).astype(float), (2, 5, 12, 30))[..., 0],
    )
    p = np.where((h["land"] | used)[..., None], p, filled(p, grown(h["land"], -3).astype(float), (2, 5, 12, 30)))
    if i in STUBBLE:
        matte = matte * (1 - 0.3 * smooth(0.15, 0.22, V) * h["land"])
    matte = np.maximum(matte * (1 - gone), locks) * ~mouth
    skin = np.maximum(gone, hidden * (1 - matte) * ~used)[..., None]
    p = p * (1 - skin) + seen * skin
    if i in COVERS:
        raw = linear(picture(own["slot"], T)[..., :3])
        p = np.where(cloth_[..., None], filled(raw, wound(i).astype(float), (2,)), p)
        if COVERS[i] == "all":
            matte = cloth_.astype(float)
        else:
            """The shadows in black hair are holes in grey hair."""
            p = np.where((matte > 0.02)[..., None], np.maximum(p, h["tint"] * 0.7 * np.minimum(1, matte)[..., None]), p)
    if i in FRINGE:
        near = oval(0.5, 0.36, 0.22, 0.25) < 1
        free = (1 - np.clip(h["hair"] * 1.6, 0, 1)) * near * h["land"]
        low = soft(p * free[..., None], 18) / np.maximum(soft(free, 18), 1e-3)[..., None]
        gain = np.clip(np.maximum(low, low[:, ::-1]) / np.maximum(low, 1e-3), 1, 1.8)
        p = np.where((soft(free, 18) > 0.02)[..., None], p * (1 + (gain - 1) * (1 - matte)[..., None]), p)
    return p, np.clip(matte, 0, 1)


def neck(i):
    """The skin below the head, with the collar's end of the neck: what hair hung over it is gone."""
    h = head(i)
    seen, hidden = nape(i)
    return h["p"] * (1 - hidden[..., None]) + seen * hidden[..., None]


def band(p, s, free, hers, over):
    """The colour along the cut round the neck, against the cheek, in a few columns."""
    cut = cut_at(hers, U)
    w = free * (((V > cut - 0.03) & (V < cut - 0.004)) if over else ((V > cut + 0.004) & (V < cut + 0.03)))
    n = RULES["columns"]
    x = (np.arange(n) + 0.5) / n
    g = np.exp(-0.5 * (((np.arange(T) + 0.5) / T - x[:, None]) / 0.029) ** 2)
    rows = (g @ (p * w[..., None]).sum(0)) / np.maximum(g @ w.sum(0), 1e-6)[:, None]
    ok = (g @ w.sum(0)) > 0.5
    rows = np.stack([np.interp(x, x[ok], rows[ok, q]) for q in range(3)], 1)
    return np.round(rows / s, 3).tolist()


def saved(name, tiles, width, high):
    out = np.zeros((high, width, 3))
    for x, y, a in tiles:
        a = np.asarray(a, float)
        out[y : y + a.shape[0], x : x + a.shape[1]] = a if a.ndim == 3 else a[..., None]
    path = f"{OUT}/{NAME}-{name}.webp"
    Image.fromarray((np.clip(out, 0, 1) * 255).round().astype(np.uint8)).save(path, quality=88, method=6)
    return os.path.getsize(path)


def hexed(c):
    return "#" + "".join(f"{round(float(x) * 255):02x}" for x in np.clip(coded(np.asarray(c)), 0, 1))


MAPS = maps()
measured = json.load(open(f"{OUT}/measured.json")) if ONLY and os.path.exists(f"{OUT}/measured.json") else {}
box = RULES["face"]
for i in ONLY or IDS:
    hers, h = i[0] == "F", head(i)
    print(i, flush=True)
    fp, beard = face(i)
    hp, matte = hair(i)
    np_ = neck(i)
    lift = lambda low, full: sized(low, full.shape[0])
    raw = linear(picture(load(i)["head"]["slot"], FINE)[..., :3])
    near = h.get("skin", h["land"]) | wound(i) if i in COVERS else h["land"]
    detail = np.clip(
        (raw + 0.002)
        / (sized(linear(picture(load(i)["head"]["slot"], T)[..., :3]) if i in COVERS else h["p"], FINE) + 0.002),
        0.4,
        2.5,
    )
    detail = np.where(sized(grown(near, -5).astype(float), FINE)[..., None] > 0.5, detail, 1)
    fine = lambda p: coded(np.clip(lift(p, raw) * detail, 0, 1))
    x0, y0, x1, y1 = [round(q * FINE) for q in box]
    w, tall = x1 - x0, y1 - y0
    iris = RULES["iris"]
    ix, iy, ir = round((iris[0] - iris[2]) * FINE), round((iris[1] - iris[2]) * FINE), round(2 * iris[2] * FINE)
    size = [
        saved(
            f"{i}-face",
            [
                (0, 0, fine(fp)[y0:y1, x0:x1]),
                (w, 0, sized(beard, FINE)[y0:y1, x0:x1]),
                (2 * w, 0, coded(raw)[iy : iy + ir, ix : ix + ir]),
            ],
            2 * w + ir,
            tall,
        )
    ]
    if i in COVERS:
        weave = linear(picture(load(i)["head"]["slot"], T)[..., :3])[grown(wound(i), -5)]
        weave = np.median(weave[weave @ LUM >= np.quantile(weave @ LUM, 0.5 if COVERS[i] == "all" else 0)], 0)
    tiles, strands = [(0, 0, fine(hp)), (FINE, 0, sized(matte, 512))], load(i).get("opacity")
    if COVERS.get(i) == "crown":
        tiles.append((FINE, 512, sized(grown(wound(i), 3).astype(float), 512)))
    if strands:
        q = picture(strands["slot"], FINE)
        solid = q[..., 3] > 0.5
        rgb = filled(sized(linear(q[..., :3]), 256), sized(solid.astype(float), 256) > 0.9, (2, 5, 12, 30))
        tiles += [
            (FINE + 512, 0, coded(np.where((q[..., 3] > 0.1)[..., None], linear(q[..., :3]), sized(rgb, FINE)))),
            (FINE, 512, sized(q[..., 3], 512)),
        ]
        shade = float(np.median(linear(q[..., :3])[solid] @ LUM))
        if i in COVERS:
            """As light as the outside of the scarf that it hangs on."""
            tiles[-2] = (FINE + 512, 0, coded(np.clip(linear(tiles[-2][2]) * (weave @ LUM / shade), 0, 1)))
            shade = float(weave @ LUM)
    else:
        shade = None
    size.append(saved(f"{i}-hair", tiles, 2 * FINE + 512 if strands else FINE + 512, FINE))
    c = cloth(i)
    y0, y1 = round(RULES["neck"][0] * 512), round(RULES["neck"][1] * 512)
    size.append(
        saved(
            f"{i}-body",
            [
                (0, 0, coded(np.clip(c["p"], 0, 1))),
                (FINE, 0, sized(c["sign"], 512)),
                (FINE, 512, sized(c["skin"], 512)),
                (0, FINE, coded(np.clip(sized(np_, 512), 0, 1))[y0:y1]),
            ],
            FINE + 512,
            FINE + y1 - y0,
        )
    )
    m = whole(i) if i not in THROAT else dict(load(i)["head"], main=h["main"])
    cut = cut_at(hers, m["uv"][:, 0])
    main, free, lent = m["t"][m["main"][m["t"][:, 0]]], m["t"][~m["main"][m["t"][:, 0]]], None
    if i == "Female_Adult_12":
        q = m["v"][free]
        free = free[~((q[:, :, 0] > 0.6) & (q[:, :, 0] < 2.6) & (q[:, :, 1] > 153) & (q[:, :, 1] < 156)).all(1)]
    above = cut_at(hers, m["uv"][np.unique(main), 0]) + 0.012 - m["uv"][np.unique(main), 1]
    if i in HANGS:
        above = np.maximum(above, sample(matte[..., None], m["uv"][np.unique(main)])[:, 0] - 0.5)
    shape = {
        "hair": clipped(picked(m, main), above),
        "loose": picked(m, free),
        "neck": clipped(
            picked(m, main), m["uv"][np.unique(main), 1] - cut_at(hers, m["uv"][np.unique(main), 0]) + 0.004
        ),
    }
    if i in THROAT:
        d = THROAT[i]
        q = whole(d)
        tri = q["t"][q["main"][q["t"][:, 0]]]
        q = clipped(picked(q, tri), q["uv"][np.unique(tri), 1] - cut_at(hers, q["uv"][np.unique(tri), 0]) + 0.004)
        q["v"] = q["v"] + sample(MAPS[i][0] - MAPS[d][0], q["uv"]) * (1 - smooth(0, 1, faded(q, d)[:, :1]))
        shape["neck"] = q
    if i in HANGS:
        q = shape["hair"]
        q["v"] = (
            q["v"]
            + q["n"]
            * (
                0.7
                * smooth(-0.05, 0.0, q["uv"][:, 1] - cut_at(hers, q["uv"][:, 0]))
                * smooth(0.2, 0.4, np.abs(q["uv"][:, 0] - 0.5))
            )[:, None]
        )
    if i in LONG:
        lent = (main >= len(load(i)["head"]["v"])).any(1)
        use = [np.unique(q) for q in (main[~lent], main[lent])]
        upper = lambda q: cut_at(hers, m["uv"][q, 0]) + 0.012 - m["uv"][q, 1]
        shape["hair"], shape["nape"] = (
            clipped(picked(m, main[~lent]), upper(use[0])),
            clipped(picked(m, main[lent]), upper(use[1])),
        )
    shape["loose"]["to"], shape["neck"]["to"] = followed(m, i, free), faded(shape["neck"], THROAT.get(i, i))
    if strands and i in COVERS:
        own = load(i)["head"]
        strands = fringed(strands, own["v"][np.unique(under_cloth(i))], own["n"][np.unique(under_cloth(i))])
    if strands:
        shape["strands"] = strands
    b, label = load(i)["body"], c["label"]
    if i == "Female_Adult_08":
        b = patched(b)
        label = np.concatenate([label, np.zeros(len(b["t"]) - len(label), int)])
    for k, name in enumerate(("top", "trousers", "arms", "legs")):
        if (label == k).any():
            shape[name] = picked(b, b["t"][label == k])
    json.dump(
        {
            "shapes": {
                k: {
                    q: np.round(m2[q], 5).tolist() if q != "t" else m2[q].tolist()
                    for q in ("v", "n", "uv", "j", "w", "t", "to")
                    if q in m2
                }
                for k, m2 in shape.items()
            },
            "off": np.round(MAPS[i][0], 4).tolist(),
            "way": np.round(MAPS[i][1], 4).tolist(),
        },
        open(f"{OUT}/{i}.json", "w"),
    )
    measured[i] = {
        "skin": hexed(h["s"]),
        "hand": hexed(c["s"]),
        "hair": hexed(h["tint"]),
        "strands": shade and round(shade, 4),
        "top": c["own"][0] is not None and hexed(c["own"][0]),
        "low": c["own"][1] is not None and hexed(c["own"][1]),
        **({"cloth": hexed(weave)} if i in COVERS else {}),
        "beard": round(float(np.median((fp @ LUM)[beard > 0.7])), 4) if (beard > 0.7).sum() > 50 else None,
        "refs": [r and round(r, 4) for r in c["refs"]],
        "over": band(hp, h["s"], 1 - matte, hers, True),
        "front": band(fp, h["s"], np.ones((T, T)), hers, True),
        "under": band(np_, h["s"], np.ones((T, T)), hers, False),
    }
    print("  bytes", size, {k: len(m2["t"]) for k, m2 in shape.items()}, flush=True)
    json.dump(measured, open(f"{OUT}/measured.json", "w"))
