import json

import numpy as np
import shapely
import shapely.ops

FAR = 3.3
JOIN = 2.5
STOP = 4.0
NEAR = 2.2
STEP = 0.5
MOST = 45.0
unit = lambda v: v / (np.hypot(*v) + 1e-9)


def whole(area, least=400.0):
    return shapely.union_all(
        [
            shapely.Polygon(q.exterior, [h for h in q.interiors if shapely.Polygon(h).area > least])
            for q in getattr(area, "geoms", [area])
            if q.geom_type == "Polygon"
        ]
    )


def heading(l, at, back=3.0):
    a = np.array(l.interpolate(at).coords[0])
    b = np.array(l.interpolate(min(at + back, l.length) if at < l.length / 2 else max(at - back, 0)).coords[0])
    return unit(a - b)


def goes_on(e, way, k, lines, tree):
    p = shapely.Point(e)
    for n in tree.query(p, predicate="dwithin", distance=JOIN):
        l = lines[n]
        s = l.project(p)
        if n == k:
            continue
        q = np.array(l.interpolate(s).coords[0])
        for u in (s + 3.0, s - 3.0, s + 6.0, s - 6.0):
            if 0 <= u <= l.length and unit(np.array(l.interpolate(u).coords[0]) - q) @ way > 0.5:
                return True
    return False


def meets(k, s, pts, lines, tree, reach=45.0, touch=0.7):
    m = (s <= min(reach, lines[k].length - 4.0)) & (s > JOIN)
    at = pts[m]
    best = np.inf
    if not len(at):
        return best
    for a, n in zip(*tree.query(at, predicate="dwithin", distance=touch)):
        if n == k or s[m][a] >= best:
            continue
        o = lines[n]
        u = o.project(at[a])
        mine = unit(
            np.array(lines[k].interpolate(lines[k].project(at[a]) + 0.5).coords[0])
            - np.array(lines[k].interpolate(max(lines[k].project(at[a]) - 0.5, 0)).coords[0])
        )
        its = unit(np.array(o.interpolate(u + 0.5).coords[0]) - np.array(o.interpolate(max(u - 0.5, 0)).coords[0]))
        if abs(mine @ its) > 0.6:
            best = float(s[m][a])
    return best


def loose(lines, road, stops):
    tree = shapely.STRtree(lines)
    tips = shapely.STRtree([shapely.Point(l.coords[c]) for l in lines for c in (0, -1)])
    halt = shapely.STRtree(stops)
    out = []
    for k, l in enumerate(lines):
        for at in (0.0, l.length):
            e = l.interpolate(at)
            area = road(e)
            shapely.prepare(area)
            if l.length < 1 or not area.contains(e) or area.boundary.distance(e) <= FAR:
                continue
            way = heading(l, at)
            p = np.array(e.coords[0])
            if goes_on(p, way, k, lines, tree):
                continue
            s = np.arange(0, l.length + STEP, STEP).clip(0, l.length)
            pts = shapely.line_interpolate_point(l, s if at == 0 else l.length - s)
            gap = np.where(shapely.contains(area, pts), shapely.distance(area.boundary, pts), 0.0)
            other = meets(k, s, pts, lines, tree)
            near = tips.query(pts, predicate="dwithin", distance=0.8)
            meet = np.array(
                [
                    l.project(tips.geometries[n]) if at == 0 else l.length - l.project(tips.geometries[n])
                    for n in np.unique(near[1][near[1] // 2 != k])
                ]
            )
            meet = meet[meet > 2] if len(meet) else meet
            left = min(
                s[gap <= 0][0] if (gap <= 0).any() else np.inf,
                meet[meet <= meet.min() + 3].max() if len(meet) else np.inf,
            )
            if other < np.inf:
                out.append((k, at > 0, float(min(other, left))))
                continue
            if len(stops) and len(halt.query(e, predicate="dwithin", distance=STOP)):
                continue
            mid = float(np.median(gap))
            usual = max(NEAR, mid + 0.4) if mid > 0 else 0.2
            if gap[0] <= usual + 0.6:
                continue
            by = float(min(s[(gap <= usual).argmax()], left))
            if by <= MOST:
                out.append((k, at > 0, by))
    return out


def piece(l, end, by):
    return shapely.simplify(
        shapely.ops.substring(l, l.length - by, l.length) if end else shapely.ops.substring(l, 0, by), 0.05
    )


def cut(l, trims):
    a, b = 0.0, l.length
    for end, by in trims:
        a, b = (a, b - by) if end else (a + by, b)
    return shapely.ops.substring(l, a, b) if b - a > 1.0 else None


def fitted(l, pieces, tree, every=6.0, most=4.0):
    got = []
    at = np.arange(min(3.0, l.length / 2), l.length, every)
    for s in at:
        a, b = (np.array(l.interpolate(min(max(s + d, 0), l.length)).coords[0]) for d in (-0.5, 0.5))
        d = unit(b - a)
        c = (a + b) / 2
        n = np.array([-d[1], d[0]]) * 6
        ray = shapely.LineString([c - n, c + n])
        hit = tree.query(ray, predicate="intersects")
        if not len(hit):
            continue
        seg = [
            q
            for q in shapely.get_parts(shapely.unary_union([pieces[k].intersection(ray) for k in hit]))
            if q.length > 0.5 and q.distance(shapely.Point(c)) < 0.05
        ]
        if seg:
            v = (shapely.get_coordinates(seg[0]) - c) @ (n / 6)
            got.append(2 * min(-v.min(), v.max()))
    return float(np.clip(np.median(got), 2.0, most)) if len(got) >= 0.6 * len(at) and np.median(got) > 1.6 else None


def wide(l, tagged, pieces, tree, usual):
    return round(fitted(l, pieces, tree) or (min(tagged, 4.0) if tagged and tagged > 1.6 else usual), 2)


def mapped():
    from land import DATA, local

    out = {}
    for e in json.loads((DATA / "paths.json").read_text())["elements"]:
        g = [(p["lon"], p["lat"]) for p in e.get("geometry") or [] if p]
        try:
            w = float(e.get("tags", {}).get("width", "").replace(" m", ""))
        except ValueError:
            continue
        if len(g) > 1:
            out[shapely.LineString(local(g)).wkb] = w
    return out


def rides(survey):
    from land import world

    out = []
    tags = mapped()
    tree = shapely.STRtree(survey)
    for l, t in world()[2]:
        h = t["highway"]
        if not (h == "cycleway" or t.get("bicycle") == "designated" and h in ("path", "footway")):
            continue
        one = t.get("oneway") in ("yes", "1", "-1")
        high = t.get("bridge") not in (None, "no")
        w = wide(l, tags.get(l.wkb), survey, tree, 1.8 if one else 2.6 if h == "cycleway" else 2.4)
        out.append([shapely.reverse(l) if t.get("oneway") == "-1" else l, w, high, one])
    return out


def settled(tracks, strands, road, stops):
    low = [k for k, t in enumerate(tracks) if not t[2]]
    lines = [tracks[k][0] for k in low] + [shapely.LineString(s[:, :2]) for s in strands]
    trims = {}
    for k, end, by in loose(lines, road, stops):
        trims.setdefault(k, []).append((end, by))
    keep = [
        [cut(t[0], trims[n]) if (n := low.index(k) if not t[2] else -1) in trims else t[0], *t[1:]]
        for k, t in enumerate(tracks)
    ]
    rows = []
    for n, s in enumerate(strands, len(low)):
        a = sum(b for e, b in trims.get(n, ()) if not e)
        z = sum(b for e, b in trims.get(n, ()) if e)
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(s[:, :2], axis=0).T))]
        s = s[(d >= a - 1e-6) & (d <= d[-1] - z + 1e-6)]
        if len(s) > 2:
            rows.append(s)
    return [t for t in keep if t[0] is not None], rows, len(trims), sum(b for v in trims.values() for _, b in v)
