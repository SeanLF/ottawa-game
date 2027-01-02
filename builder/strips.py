import functools
import pickle

import numpy as np
import shapely
from scipy.ndimage import gaussian_filter1d

from land import CELL, HERE

KIND = {"path": 8, "ride": 9, "rail": 10, "rill": 11, "bed": 12}
PLAN = (
    (15.0, (("bed", 1.6), ("ride", 3.0), ("bed", 1.4), ("path", 2.6), ("rill", 1.0), ("rail", 3.2), ("bed", 1.6))),
    (10.5, (("bed", 1.1), ("ride", 2.6), ("path", 2.4), ("rail", 3.2), ("bed", 1.1))),
    (11.5, (("bed", 1.6), ("ride", 3.0), ("rill", 0.9), ("path", 3.4), ("bed", 1.6))),
    (8.0, (("bed", 1.4), ("ride", 2.6), ("path", 2.4), ("bed", 1.2))),
    (5.0, (("bed", 1.0), ("path", 3.0), ("bed", 0.8))),
    (0.0, (("path", 3.0),)),
)


def plan(width, rail):
    for least, v in PLAN:
        if width >= least and (rail or not any(k == "rail" for k, _ in v)):
            return v
    return PLAN[-1][1]


def shares(width, rail):
    v = plan(width, rail)
    fixed = sum(w for k, w in v if k != "bed")
    beds = [w for k, w in v if k == "bed"]
    spare = width - fixed
    scale = spare / sum(beds) if beds and spare > 0 else 1.0
    at = width / 2
    out = []
    for k, w in v:
        w = w * scale if k == "bed" else w * min(1.0, width / fixed)
        out.append((k, at, at - w))
        at -= w
    return out


RANK = {"primary": 4, "secondary": 3, "tertiary": 2, "unclassified": 1, "residential": 1, "living_street": 0}
RAILS = {
    "Rideau Street",
    "Wellington Street",
    "Bank Street",
    "Elgin Street",
    "Somerset Street West",
    "Carling Avenue",
    "Montreal Road",
    "St. Laurent Boulevard",
    "Bronson Avenue",
}


def ribbons(N, least=12.0):
    out = []
    E = N["edges"]
    for p in N["spines"]:
        for q in p["sections"]:
            e = E[q["run"][0][0]]
            c = e["class"].replace("_link", "")
            if c not in RANK:
                continue
            u = np.flatnonzero((p["s"] >= q["from"] - 1e-6) & (p["s"] <= q["to"] + 1e-6) & (p["place"] == 0))
            cuts = np.flatnonzero(np.diff(u) > 1) + 1
            for k in np.split(u, cuts):
                if len(k) < 3 or p["s"][k[-1]] - p["s"][k[0]] < least:
                    continue
                l, r = (
                    gaussian_filter1d(
                        np.interp(k, k[~p["mouth"][k]], p["kerb"][s][k][~p["mouth"][k]])
                        if (~p["mouth"][k]).any()
                        else p["kerb"][s][k],
                        4.0,
                        mode="nearest",
                    )
                    for s in (0, 1)
                )
                wide = float(np.percentile(l + r, 15))
                mid = (l - r) / 2
                for kind, a, b in shares(wide, e.get("name") in RAILS):
                    at = p["at"][k] + p["normal"][k] * (mid + (a + b) / 2)[:, None]
                    out.append(
                        {
                            "kind": kind,
                            "wide": a - b,
                            "rank": RANK[c],
                            "from": float(p["s"][k[0]]),
                            "at": at,
                            "mouth": p["mouth"][k],
                        }
                    )
    out.sort(key=lambda v: v["rank"])
    return out


FILE = HERE / "cache/st1_strips.pkl"
EVERY = 8.5


def rows(v, mouth):
    a = v["at"]
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(a, axis=0).T))]
    t = np.arange(4.0, s[-1] - 3, EVERY)
    k = np.searchsorted(s, t).clip(0, len(s) - 1)
    t = t[~mouth[k]]
    return np.c_[np.interp(t, s, a[:, 0]), np.interp(t, s, a[:, 1])]


def built(N):
    R = ribbons(N)
    marks = []
    shape = []
    trees = []
    for v in R:
        a, w, kind, shut = v["at"], v["wide"], v["kind"], v["mouth"]
        if kind == "bed":
            if w >= 1.0:
                trees.append(rows(v, shut))
            continue
        l = shapely.LineString(a)
        if kind in ("path", "ride"):
            shape.append(shapely.simplify(l, 0.03).buffer(w / 2, cap_style="flat", join_style="mitre"))
        if kind == "path":
            continue
        for q in (
            [np.arange(len(a))]
            if kind == "ride"
            else np.split(np.arange(len(a)), np.flatnonzero(np.diff(shut.astype(int))) + 1)
        ):
            if len(q) > 2 and (kind == "ride" or not shut[q[0]]):
                marks.append((KIND[kind], w, a[q], v["from"] + 2.0 * float(q[0]), 0, 0))
    return marks, shape, np.concatenate(trees)


@functools.lru_cache(1)
def kept():
    marks, shape, trees = pickle.loads(FILE.read_bytes())
    return marks, shapely.STRtree([shapely.LineString(m[2]) for m in marks]), shape, shapely.STRtree(shape), trees


def off(x0, y0, n):
    import cv2

    import roads

    _, _, shape, T, _ = kept()
    b = shapely.box(x0 - 6, y0 - 6, x0 + n + 6, y0 + n + 6)
    s = [shape[k] for k in T.query(b, predicate="intersects")]
    return (
        -cv2.resize(roads.signed(shapely.unary_union(s), x0, y0, n, 0.25), (n, n), interpolation=cv2.INTER_AREA)
        if s
        else np.full((n, n), 60.0, np.float32)
    )


def trees(i, j):
    t = kept()[4]
    return t[((t >= [i * CELL, j * CELL]) & (t < [(i + 1) * CELL, (j + 1) * CELL])).all(1)]


if __name__ == "__main__":
    M, S, T = built(pickle.loads((HERE / "cache/st1_net.pkl").read_bytes()))
    FILE.write_bytes(pickle.dumps((M, S, T)))
    print(len(M), "marks", len(S), "paths", len(T), "trees")
