import json, pickle, re, numpy as np
from scipy.ndimage import gaussian_filter1d
from land import HERE

STRIPS = HERE / "cache/st1_strips.pkl"
RAIL = 10
GRAIN = 4.0
NEAR = 45.0
ALONG = 0.85
SOFT = 2.5
EVERY = 390.0
INSET = 34.0
SLIP = 70.0
HALF = 30.0
LINES = (
    ("T1", ((-1010, -235), (-120, 300), (40, 375), (470, 640), (1700, 1385), (1850, 1395))),
    ("T2", ((190, -905), (780, -2385))),
    ("T3", ((-1950, -1600), (-760, -1040), (10, -620))),
    ("T4", ((-915, -575), (-70, -2700))),
)


def far(a):
    return np.r_[0, np.cumsum(np.hypot(*np.diff(a, axis=0).T))]


def beside(way, p):
    best = (1e9, 0.0)
    s = far(way)
    for k in range(len(way) - 1):
        u = way[k + 1] - way[k]
        l = np.hypot(*u)
        t = np.clip((p - way[k]) @ u / l / l, 0, 1)
        d = np.hypot(*(p - way[k] - u * t))
        best = min(best, (d, s[k] + l * t))
    return best


def chained(way, pieces):
    way = np.array(way, float)
    mine = []
    for a in pieces:
        (d0, s0), (d1, s1) = beside(way, a[0]), beside(way, a[-1])
        if max(d0, d1) < NEAR and abs(s1 - s0) > ALONG * far(a)[-1]:
            mine.append((min(s0, s1), max(s0, s1), a if s1 > s0 else a[::-1], s1 > s0))
    mine.sort(key=lambda m: m[0])
    out = []
    open_ = []
    end = -1e9
    turned = sum(far(a)[-1] * (1 if on else -1) for *_, a, on in mine)
    for s0, s1, a, on in mine:
        if s0 < end - 6 or on != (turned > 0):
            continue
        out.append(a)
        end = s1
    p = np.concatenate(out)
    s = far(p)
    t = np.linspace(0, s[-1], int(s[-1] / GRAIN) + 1)
    line = np.c_[np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])]
    line = np.c_[
        gaussian_filter1d(line[:, 0], SOFT, mode="nearest"), gaussian_filter1d(line[:, 1], SOFT, mode="nearest")
    ]
    gaps = []
    at = 0.0
    for a, b in zip(out, out[1:]):
        at += far(a)[-1]
        g = float(np.hypot(*(b[0] - a[-1])))
        gaps.append((at, at + g))
        at += g
    return line, gaps, turned > 0


def halts(long, gaps):
    n = max(2, round((long - 2 * INSET) / EVERY) + 1)
    want = np.linspace(INSET, long - INSET, n)
    room = lambda s: min([1e9, *(max(a - s, s - b, -1.0) for a, b in gaps if b - a > 8)])
    out = []
    for k, s in enumerate(want):
        near = np.arange(s - (SLIP if 0 < k else 0), s + (SLIP if k < n - 1 else 0) + 1, 4.0)
        out.append(float(max(near, key=lambda v: min(room(v), HALF) - abs(v - s) * 0.05)))
    return out


def titled(name):
    return (
        re.sub(r"\s+", " ", re.sub(r"\b(ST|AVE|RD|BLVD|DR|PL)\b\.?", "", name.split("/")[-1].strip(), flags=re.I))
        .strip()
        .title()
    )


def build(stops):
    pieces = [np.asarray(m[2], float) for m in pickle.loads(STRIPS.read_bytes())[0] if m[0] == RAIL]
    at = np.array([s[:2] for s in stops], float)
    out = []
    for name, way in LINES:
        line, gaps, onward = chained(way, pieces)
        s = far(line)
        marks = halts(s[-1], gaps)
        told = []
        for m in marks:
            p = np.array([np.interp(m, s, line[:, 0]), np.interp(m, s, line[:, 1])])
            k = int(np.hypot(*(at - p).T).argmin())
            told.append(titled(stops[k][2]))
        out.append(
            {
                "name": name,
                "onward": bool(onward),
                "at": np.diff(np.round(line * 10).astype(int), axis=0, prepend=0 * line[:1].astype(int))
                .ravel()
                .tolist(),
                "stops": [[round(m, 1), t] for m, t in zip(marks, told)],
            }
        )
    return out
