import collections
import json
import math
import pickle
import time

import numpy as np
import shapely
from jsonschema import Draft202012Validator

import osm
from home import HERE
from land import local
from streets import REACH

SAY = {"Signalled": "signals"}
LEVEL = lambda t: (
    max(-5, min(5, int(float(t.get("layer", "0").split(";")[0] or 0))))
    if t.get("layer", "0").split(";")[0].lstrip("-").replace(".", "").isdigit()
    else 0
)
flat = lambda a, tol=0.03: np.round(shapely.get_coordinates(shapely.simplify(shapely.LineString(a), tol)), 2).tolist()


def foot(t):
    h = t.get("highway")
    f = t.get("footway")
    return (
        "crossing"
        if "crossing" in (f, t.get("path"), t.get("cycleway"))
        else "sidewalk"
        if f == "sidewalk"
        else "steps"
        if h == "steps"
        else "plaza"
        if h == "pedestrian"
        else "cycleway"
        if h == "cycleway"
        else "link"
        if f in ("link", "traffic_island", "access_aisle")
        else "path"
    )


def walks():
    ways, _ = osm.osm()
    W = [
        w
        for w in ways.values()
        if w["tags"].get("highway") in ("footway", "path", "steps", "pedestrian", "cycleway", "corridor")
        and "nodes" in w
        and w["tags"].get("area") != "yes"
        and len(w["nodes"]) == len(w["geometry"])
    ]
    use = collections.Counter(n for w in W for n in w["nodes"])
    out = []
    for w in W:
        a = np.array(local([(p["lon"], p["lat"]) for p in w["geometry"]]))
        n = w["nodes"]
        t = w["tags"]
        cut = [0] + [k for k in range(1, len(n) - 1) if use[n[k]] > 1] + [len(n) - 1]
        for u, v in zip(cut, cut[1:]):
            if np.hypot(*np.diff(a[u : v + 1], axis=0).T).sum() > 0.05:
                out.append(
                    {
                        "osm": [w["id"]],
                        "kind": foot(t),
                        "from": n[u],
                        "to": n[v],
                        "line": np.round(a[u : v + 1], 2).tolist(),
                        "level": LEVEL(t),
                        "indoor": t.get("indoor") == "yes"
                        or t.get("highway") == "corridor"
                        or t.get("tunnel") == "yes",
                    }
                )
    return out


def shape(N, C, control, cut):
    E, at, P = N["edges"], N["at"], N["spines"]
    nodes = []
    edges = []
    free = {i for i in E if (i, 0) in at and (i, 1) in at}

    def mean(i, side):
        n, s, d, _ = at[i, 0]
        _, s2, _, _ = at[i, 1]
        p = P[n]
        k = (p["s"] >= min(s, s2) - 1e-6) & (p["s"] <= max(s, s2) + 1e-6)
        k = k if k.any() else np.arange(len(p["s"])) == np.argmin(abs(p["s"] - s))
        q = side if d > 0 else 1 - side
        return (
            max(0.1, round(float(np.median(p["kerb"][q][k])), 2)),
            bool(np.mean(p["free"][q][k]) > 0.5),
            bool(np.isfinite(p["paved"][q][k]).mean() > 0.5),
            p,
            s,
            q,
        )

    for i, e in E.items():
        side = [
            mean(i, q)
            if i in free
            else (max(0.1, round(sum(l["wide"] for l in e["lanes"]) / 2, 2)), False, False, None, 0, q)
            for q in (0, 1)
        ]
        src = []
        for m in side:
            sec = next(
                (
                    x
                    for x in (m[3]["sections"] if m[3] is not None else [])
                    if x["from"] - 1e-6 <= m[4] <= x["to"] + 1e-6
                ),
                None,
            )
            src.append("survey" if m[1] else sec["source"][m[5]] if sec and "source" in sec else "tags")
        edges.append(
            {
                "id": i,
                "osm": sorted(set(e["osm"])),
                "from": e["from"],
                "to": e["to"],
                "name": e["name"] or "",
                "class": e["class"],
                "place": e["place"],
                "level": max(-5, min(5, int(e["level"]))),
                "line": flat(e["at"]),
                "trim": [round(float(max(0, t)), 2) for t in e["trim"]],
                "lanes": [
                    {
                        k: (round(float(v), 2) if k == "wide" else v)
                        for k, v in l.items()
                        if k in ("kind", "way", "wide") or k == "turns" and v
                    }
                    for l in e["lanes"]
                ],
                "kerb": [side[0][0], side[1][0]],
                "walk": [side[0][2], side[1][2]],
                "source": src,
                **({"speed": float(e["speed"])} if e.get("speed") else {}),
            }
        )
    used = {e[k] for e in E.values() for k in ("from", "to")}
    for n, v in N["nodes"].items():
        if n not in used:
            continue
        r = np.asarray(v["ring"])
        r = np.r_[r, r[:1]] if len(r) and np.hypot(*(r[0] - r[-1])) > 0.01 else r
        arms = N["arms"][n]
        face = lambda a: -math.atan2(*(np.asarray(E[a[0]]["at"])[[1, -2][a[1]]] - r.mean(0))[::-1])
        nodes.append(
            {
                "id": n,
                "osm": sorted(set(v["osm"])),
                "at": np.round(r.mean(0), 2).tolist(),
                "ring": np.round(r, 2).tolist(),
                "kind": "junction" if len(arms) > 2 else "joint" if len(arms) == 2 else "end",
                "control": control.get(N["head"].get(n), "none"),
                "arms": [
                    {
                        "edge": i,
                        "end": k,
                        "halt": None if cut.get((i, k), (0, None))[1] is None else round(float(cut[i, k][1]), 2),
                    }
                    for i, k in sorted(arms, key=face)
                ],
            }
        )
    return {
        "made": {
            "osm": time.strftime("%Y-%m-%d", time.gmtime((HERE / "cache/osm_inner.json").stat().st_mtime)),
            "tool": "osm2streets-js 0.1.4",
            "survey": "City of Ottawa sidewalks and pathways",
            "reach": float(REACH),
        },
        "nodes": nodes,
        "edges": edges,
        "crossings": [
            {
                **{k: c[k] for k in ("id", "osm", "wide", "paint", "control", "bike", "node", "edge", "lands")},
                "line": np.round(c["line"], 2).tolist(),
            }
            for c in C
        ],
        "walks": walks(),
    }


def valid(D):
    bad = [
        f"{'/'.join(map(str, e.absolute_path))}: {e.message[:120]}"
        for e in Draft202012Validator(json.loads((HERE / "streets.schema.json").read_text())).iter_errors(D)
    ]
    N = {n["id"]: n for n in D["nodes"]}
    E = {e["id"]: e for e in D["edges"]}
    bad += (
        [f"edge {e['id']} has no node {e[k]}" for e in D["edges"] for k in ("from", "to") if e[k] not in N]
        + [
            f"node {n['id']} lists edge {a['edge']} which does not end there"
            for n in D["nodes"]
            for a in n["arms"]
            if a["edge"] not in E or E[a["edge"]][("from", "to")[a["end"]]] != n["id"]
        ]
        + [
            f"edge {e['id']} is missing from its node"
            for e in D["edges"]
            for k, q in enumerate(("from", "to"))
            if e[q] in N and not any(a["edge"] == e["id"] and a["end"] == k for a in N[e[q]]["arms"])
        ]
        + [
            f"crossing {c['id']} points at nothing"
            for c in D["crossings"]
            if c["edge"] not in E and c["edge"] is not None or c["node"] not in N and c["node"] is not None
        ]
    )
    return bad


def write():
    N = pickle.loads((HERE / "cache/st1_net.pkl").read_bytes())
    C, control, cut = pickle.loads((HERE / "cache/st1_cross.pkl").read_bytes())
    D = shape(N, C, control, cut)
    bad = valid(D)
    f = HERE / "cache/streets.json"
    print(
        len(D["nodes"]),
        "nodes",
        len(D["edges"]),
        "edges",
        len(D["crossings"]),
        "crossings",
        len(D["walks"]),
        "walks; broken rules",
        len(bad),
        *bad[:12],
        sep="\n  " if bad else " ",
    )
    if bad:
        raise SystemExit("the network breaks its own contract")
    f.write_text(json.dumps(D, separators=(",", ":")))
    print(f.name, round(f.stat().st_size / 1e6, 1), "MB")


if __name__ == "__main__":
    write()
