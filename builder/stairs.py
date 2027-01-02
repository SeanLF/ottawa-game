import functools
import json

import numpy as np
import shapely

from land import HERE, world

RISE, WIDE, STEEP, NEAR, EDGE = 0.16, 2.0, 0.7, 1.5, 0.35
SORT = {"wood": 1, "stone": 2, "rock": 2, "paving_stones": 2, "sett": 2}


def number(v, least, most):
    try:
        x = float(str(v).split(";")[0].split(" ")[0].replace("'", ""))
    except ValueError:
        return None
    return x if least <= x <= most else None


def ends(a, b, count, up):
    """The heights of both ends out of the heights each could have: the street, or the bridge it meets."""
    want = count * RISE if count else None
    best = None
    for p in a:
        for q in b:
            rise = (q - p) * (up or 1)
            cost = abs(abs(q - p) - want) if want else (0 if rise > 0.3 else 2) - 0.01 * abs(q - p)
            cost += 1.5 if up and rise < 0 else 0
            if best is None or cost < best[0] - 1e-9:
                best = (cost, p, q)
    return best[1:]


def profile(s, ground, z0, z1, hung):
    """Heights along a stair that never goes down again and never lies under the ground; hung: it ends on a bridge, so it climbs evenly."""
    turn = z1 < z0
    g = np.asarray(ground, float)[::-1] if turn else np.asarray(ground, float)
    at = s[-1] - s[::-1] if turn else np.asarray(s, float)
    lo, hi = min(z0, z1), max(z0, z1)
    steep = max(STEEP, (hi - lo) / max(at[-1], 0.1))
    g = np.clip(g, lo, hi)
    g[0], g[-1] = lo, hi
    z = np.maximum.accumulate((g[None] - steep * abs(at[:, None] - at[None])).max(1))
    z = np.maximum(z, lo + (hi - lo) * at / at[-1]) if hung else z
    z[0] = max(lo, z[0])
    return z[::-1] if turn else z


def plain(s, p, z, low, off=0.03):
    """Only the points where a stair bends or changes its slope; each keeps the lowest ground up to its neighbours."""
    turn = np.r_[True, abs(np.diff(np.unwrap(np.arctan2(*np.diff(p, axis=0).T[::-1])))) > 0.02, True]
    bend = set(
        np.round(shapely.get_coordinates(shapely.simplify(shapely.LineString(np.c_[s, z]), off))[:, 0], 6).tolist()
    )
    on = np.flatnonzero(turn | np.array([round(float(v), 6) in bend for v in s]))
    return np.c_[
        p[on], z[on], [low[max(0, a) : b + 1].min() for a, b in zip(np.r_[on[0], on[:-1]], np.r_[on[1:], on[-1]])]
    ]


def treads(rise, count):
    n = max(1, round(rise / RISE))
    return int(count) if count and 0.1 <= rise / count <= 0.21 else n


def tagged():
    return {
        e["id"]: e["tags"]
        for e in json.loads((HERE / "cache/osm_inner.json").read_bytes())["elements"]
        if e["type"] == "way" and e.get("tags", {}).get("highway") == "steps"
    }


def mapped():
    """The outdoor stairs of the map: number, tags, width and line."""
    T = tagged()
    P, PT, *_ = world()
    out = []
    for q in json.loads((HERE / "cache/streets.json").read_bytes())["walks"]:
        if q["kind"] != "steps" or q["indoor"] or q["level"] < 0:
            continue
        t = next((T[k] for k in q["osm"] if k in T), {})
        l = shapely.LineString(q["line"])
        if (
            "conveying" in t
            or t.get("tunnel") not in (None, "no")
            or t.get("indoor") == "yes"
            or t.get("covered") == "yes"
            or l.length < 0.6
            or shapely.unary_union([P[k][1] for k in PT.query(l, predicate="intersects")]).intersection(l).length
            > 0.4 * l.length
        ):
            continue
        out.append((q["osm"][0], t, number(t.get("width"), 0.8, 14) or WIDE, l))
    return out


def footprints():
    return [l.buffer(wide / 2 + 0.4, cap_style="flat") for _, _, wide, l in mapped()]


def rows(ground, deck):
    W = []
    out = []
    for name, t, wide, l in mapped():
        s = np.unique(
            np.r_[
                np.arange(0, l.length, 0.5), l.length, shapely.line_locate_point(l, shapely.points(np.array(l.coords)))
            ]
        )
        p = shapely.get_coordinates(shapely.line_interpolate_point(l, s))
        e = np.gradient(p, axis=0)
        e /= np.maximum(np.hypot(*e.T), 1e-9)[:, None]
        n = np.c_[-e[:, 1], e[:, 0]]
        W.append(
            (
                name,
                t,
                wide,
                s,
                p,
                np.stack([p + n * v for v in (-wide / 2, 0, wide / 2, -wide / 2 - EDGE, wide / 2 + EDGE)]),
            )
        )
    G = np.split(
        ground(np.concatenate([w[-1].reshape(-1, 2) for w in W])),
        np.cumsum([w[-1].shape[0] * w[-1].shape[1] for w in W])[:-1],
    )
    for (name, t, wide, s, p, _), g in zip(W, G):
        g = g.reshape(5, -1)
        high, low, mid = g[:3].max(0), g[:3].min(0), np.median(g[:3], 0)
        count = number(t.get("step_count"), 1, 400)
        up = {"up": 1, "down": -1}.get(t.get("incline"), 0)
        over = [deck(p[k], NEAR) for k in (0, -1)]
        z0, z1 = ends([mid[0], *over[0]], [mid[-1], *over[1]], count, up)
        rise = abs(z1 - z0)
        if rise < 0.12 or rise > 0.8 * s[-1]:
            continue
        z = profile(s, mid, z0, z1, z0 != mid[0] or z1 != mid[-1])
        at = plain(s, p, z, np.minimum(low, z))
        k = [int(np.hypot(*(p - q).T).argmin()) for q in at[:, :2]]
        out.append(
            {
                "id": name,
                "wide": round(wide, 1),
                "sort": SORT.get(t.get("surface"), 0),
                "n": treads(rise, count),
                "at": np.round(at, 2).ravel().tolist(),
                "bank": np.round(g[4:2:-1, k].T, 2).ravel().tolist(),
                "cut": bool((high > z + 0.08).any()),
            }
        )
    return out


def climb(stair, meets):
    """The same stair, climbing evenly to the edge of the deck it meets instead of lying on the ground under it."""
    x, y, top, under = meets
    at = np.reshape(stair["at"], (-1, 4)).copy()
    at[-1] = x, y, top, under
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(at[:, :2], axis=0).T))]
    at[:, 2] = at[0, 2] + (top - at[0, 2]) * s / s[-1]
    return {
        **stair,
        "n": treads(top - at[0, 2], None),
        "at": np.round(at, 2).ravel().tolist(),
        "bank": [*stair["bank"][:-2], under, under],
        "cut": False,
    }


def met(stairs):
    meets = {row["id"]: row["meets"] for row in json.loads((HERE / "stairs_on_decks.json").read_text())}
    return [climb(v, meets[v["id"]]) if v["id"] in meets else v for v in stairs]


@functools.lru_cache(1)
def built():
    import bridges
    import soil

    B, G, T = bridges.cover()

    def deck(p, near):
        return [
            float(
                bridges.high(
                    B[k]["grid"],
                    np.array([shapely.get_coordinates(shapely.ops.nearest_points(G[k], shapely.Point(p))[0])[0]]),
                )[0]
            )
            for k in T.query(shapely.Point(p).buffer(near), predicate="intersects")
        ]

    return met(rows(soil.drawn, deck))


def openings():
    """Footprints of the stairs that lie deeper than the ground at one side; there the ground is cut out, or grass would grow through the steps."""
    return [
        shapely.LineString(np.reshape(v["at"], (-1, 4))[:, :2]).buffer(
            v["wide"] / 2 + 0.16, cap_style="flat", join_style="mitre", mitre_limit=2.0
        )
        for v in built()
        if v["cut"]
    ]


def served():
    return json.dumps(built(), separators=(",", ":")).encode()


if __name__ == "__main__":
    v = built()
    r = np.array([abs(x["at"][-2] - x["at"][2]) for x in v])
    L = np.array([np.hypot(*np.diff(np.reshape(x["at"], (-1, 4))[:, :2], axis=0).T).sum() for x in v])
    print(
        len(v),
        "stairs",
        sum(x["n"] for x in v),
        "steps",
        round(len(served()) / 1e6, 2),
        "MB; steeper than 45 degrees",
        int((r > L).sum()),
        "rise over 6 m",
        [(x["id"], x["n"], round(float(a), 1), round(float(b), 1)) for x, a, b in zip(v, r, L) if a > 6][:12],
    )
    print([x for x in v if x["id"] == 275607509])
