import collections
import csv
import datetime
import functools
import io
import json
import math
import os
import threading
import time
import urllib.request
import zipfile
import zoneinfo

import numpy as np
import shapely
import shapely.ops

import drives
import trains
from land import AG, DATA, HERE, local

REACH = 2450
STEP = 4.0
OFFSIDE = 1.7
ZIP = HERE / "gtfs/gtfs.zip"
moved = collections.Counter()
DAYS = "monday tuesday wednesday thursday friday saturday sunday".split()


def table(z, name):
    return csv.DictReader(io.TextIOWrapper(z.open(name + ".txt"), "utf-8-sig"))


def services(calendar, changes, day):
    s = day.strftime("%Y%m%d")
    on = {c["service_id"] for c in calendar if c["start_date"] <= s <= c["end_date"] and c[DAYS[day.weekday()]] == "1"}
    for c in changes:
        if c["date"] == s:
            (on.add if c["exception_type"] == "1" else on.discard)(c["service_id"])
    return on


def covered(day, first, last):
    if first <= day <= last:
        return day
    back = last - datetime.timedelta((last.weekday() - day.weekday()) % 7)
    return back


def clock(t):
    h, m, s = t.split(":")
    return int(h) * 3600 + int(m) * 60 + int(s)


def num(v, other):
    try:
        return float(str(v).split(";")[0].split()[0])
    except (ValueError, IndexError):
        return other


def network():
    ways = [w[:9] + [np.reshape(w[9:], (-1, 2))] for w in json.loads(drives.drives())["ways"] if w[6] >= 0]
    seen = set()
    for name in ("roads", "local"):
        for e in json.loads((DATA / f"{name}.json").read_text())["elements"]:
            t = e.get("tags", {})
            bus = (
                t.get("highway") == "busway"
                or "yes" in (t.get("bus"), t.get("psv"))
                or "designated" in (t.get("bus"), t.get("psv"))
            )
            under = t.get("tunnel") not in (None, "no")
            if (
                e["type"] != "way"
                or e["id"] in seen
                or "geometry" not in e
                or not under
                and (not bus or t.get("access") not in ("no", "private") and t.get("highway") in drives.SPEED)
            ):
                continue
            seen.add(e["id"])
            xy = np.array(local([[g["lon"], g["lat"]] for g in e["geometry"]]))
            one = t.get("oneway") == "yes"
            n = int(num(t.get("lanes"), 1 if one else 2))
            if np.hypot(*xy.T).min() < REACH:
                ways.append(
                    [
                        -1,
                        -1,
                        n if one else max(1, n // 2),
                        0 if one else max(1, n // 2),
                        3.4,
                        40,
                        2,
                        2 if under else int(t.get("bridge") not in (None, "no")),
                        0,
                        xy,
                    ]
                )
    return ways


def along(line):
    d = np.hypot(*np.diff(line, axis=0).T)
    return np.r_[0, np.cumsum(d)]


def at(line, far, s):
    return np.c_[np.interp(s, far, line[:, 0]), np.interp(s, far, line[:, 1])]


def match(line, ways, lines, tree):
    far = along(line)
    s = np.arange(0, far[-1], STEP)
    p = at(line, far, s)
    q = at(line, far, np.minimum(s + 3, far[-1])) - at(line, far, np.maximum(s - 3, 0))
    q /= np.maximum(np.hypot(*q.T), 1e-6)[:, None]
    near = [[] for _ in s]
    for k, w in tree.query(shapely.points(p), predicate="dwithin", distance=17).T:
        near[k].append(w)
    old = {(-1, 1): 0.0}
    back = []
    for k, c in enumerate(near):
        point = shapely.Point(p[k])
        now = {(-1, 1): 9.0}
        for w in c:
            l = lines[w]
            d = l.project(point)
            a, b = l.interpolate(max(0, d - 2)), l.interpolate(min(l.length, d + 2))
            u = np.array([b.x - a.x, b.y - a.y])
            u /= max(np.hypot(*u), 1e-6)
            cos = float(u @ q[k])
            off = l.distance(point)
            for forth, lanes in ((1, ways[w][2]), (0, ways[w][3])):
                if lanes and (cos if forth else -cos) > 0.55:
                    now[w, forth] = off * off / 18 + (1 - abs(cos)) * 4
        step = {}
        best = {}
        low = min(old, key=old.get)
        for j, c2 in now.items():
            here = old.get(j, math.inf)
            jump = min(
                (
                    (
                        v
                        + (
                            1.2 if i[0] >= 0 and j[0] >= 0 and set(ways[i[0]][:2]) & set(ways[j[0]][:2]) - {-1} else 5.0
                        ),
                        i,
                    )
                    for i, v in old.items()
                    if i != j
                ),
                default=(math.inf, low),
            )
            v, i = min((here, j), jump)
            step[j] = v + c2
            best[j] = i
        back.append(best)
        old = step
    j = min(old, key=old.get)
    out = []
    for best in reversed(back):
        out.append(j)
        j = best[j]
    return s, p, out[::-1]


def right(line):
    d = np.diff(line, axis=0)
    d = np.concatenate([d[:1], d]) if len(d) else d
    e = np.r_[d[1:], d[-1:]]
    t = d / np.maximum(np.hypot(*d.T), 1e-6)[:, None] + e / np.maximum(np.hypot(*e.T), 1e-6)[:, None]
    t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]
    return np.c_[t[:, 1], -t[:, 0]]


def smooth(line, sigma):
    far = along(line)
    keep = np.r_[True, np.diff(far) > 1e-3]
    line, far = line[keep], far[keep]
    n = max(4, int(far[-1] / 1.0))
    s = np.linspace(0, far[-1], n + 1)
    p = at(line, far, s)
    r = int(sigma * 3)
    w = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    w /= w.sum()
    long = np.r_[2 * p[0] - p[r:0:-1], p, 2 * p[-1] - p[-2 : -r - 2 : -1]] if len(p) > r + 1 else None
    return p if long is None else np.c_[np.convolve(long[:, 0], w, "valid"), np.convolve(long[:, 1], w, "valid")]


def drive(line, ways, lines, tree):
    s, p, who = match(line, ways, lines, tree)
    runs = []
    for k, j in enumerate(who):
        if runs and runs[-1][0] == j:
            runs[-1][2] = k
        else:
            runs.append([j, k, k])
    runs = [r for r in runs if r[2] - r[1] >= (3 if r[0][0] >= 0 else 12)] or runs
    parts = []
    for (w, forth), a, b in runs:
        if w < 0:
            xy = p[a : b + 1]
            parts.append([xy + right(xy) * OFFSIDE if len(xy) > 1 else xy, 0])
            continue
        l = lines[w]
        d = sorted(l.project(shapely.Point(p[k])) for k in (a, b))
        c = shapely.get_coordinates(shapely.ops.substring(l, max(0, d[0] - STEP / 2), min(l.length, d[1] + STEP / 2)))
        if len(c) < 2 or np.hypot(*(c[-1] - c[0])) < 0.5:
            continue
        c = c if forth else c[::-1]
        f, g, wide = ways[w][2], ways[w][3], ways[w][4]
        parts.append([c + right(c) * ((f + g) * wide / 2 - wide / 2), ways[w][7]])
    out = []
    up = []
    for k, (c, b) in enumerate(parts):
        far = along(c)
        cut = [0.0, far[-1]]
        for side, other in ((0, k - 1), (1, k + 1)):
            if not 0 <= other < len(parts):
                continue
            o = parts[other][0]
            h = c[1] - c[0] if side == 0 else c[-1] - c[-2]
            g = (o[-1] - o[-2] if side == 0 else o[1] - o[0]) if len(o) > 1 else h
            turn = abs(math.atan2(h[0] * g[1] - h[1] * g[0], h @ g))
            trim = min(far[-1] * 0.42, 10.0 if turn > 0.35 else 13.0)
            cut[side] = trim if side == 0 else far[-1] - trim
        s2 = np.unique(np.r_[cut[0], far[(far > cut[0]) & (far < cut[1])], cut[1]])
        c = at(c, far, s2)
        if out:
            a, b2 = out[-2] if len(out) > 1 else out[-1], out[-1]
            u, v = b2 - a, c[1] - c[0] if len(c) > 1 else b2 - a
            gap = c[0] - b2
            bend = u[0] * v[1] - u[1] * v[0]
            lu, lv = np.hypot(*u), np.hypot(*v)
            t = (gap[0] * v[1] - gap[1] * v[0]) / bend if abs(bend) > 0.2 * lu * lv else -1
            far2 = np.hypot(*gap)
            mid = b2 + u * t if 0 < t * lu < far2 * 1.6 else (b2 + c[0]) / 2
            for f in np.linspace(0, 1, max(2, int(far2 / 1.5)) + 1)[1:-1]:
                out.append((1 - f) ** 2 * b2 + 2 * f * (1 - f) * mid + f * f * c[0])
                up.append(b)
        out += list(c)
        up += [b] * len(c)
    if len(out) < 2:
        return None
    raw, up = forward(np.array(out), up)
    fine, _ = forward(smooth(raw, 2.6), [0] * 10**5)
    fine = smooth(fine, 1.6)
    share = np.linspace(0, 1, len(fine))
    far = along(raw)
    flag = np.array(up)[np.abs(far[:, None] / far[-1] - share).argmin(0)]
    keep = np.isin(
        np.round(fine, 4).view([("", float)] * 2).ravel(),
        np.round(np.array(shapely.LineString(fine).simplify(0.07).coords), 4).copy().view([("", float)] * 2).ravel(),
    )
    keep |= np.r_[False, flag[1:] != flag[:-1]]
    return fine[keep], flag[keep]


def forward(line, up):
    keep = list(range(len(line)))
    k = 1
    while k < len(keep) - 1:
        a, b, c = line[keep[k - 1]], line[keep[k]], line[keep[k + 1]]
        u, v = b - a, c - b
        if math.hypot(*u) < 0.3 or u @ v < -0.1 * math.hypot(*u) * math.hypot(*v):
            keep.pop(k)
            k = max(1, k - 1)
        else:
            k += 1
    return line[keep], [up[k] for k in keep]


def stops(line, spots, goal):
    far = along(line)
    l = shapely.LineString(line)
    s = np.arange(0, far[-1], 2.0)
    p = at(line, far, s)
    out = []
    low = 0.0
    for q, g in zip(spots, goal):
        cost = np.hypot(*(p - q).T) + np.where(s < low, 1e3, 0) + 0.03 * np.abs(s - g)
        k = int(cost.argmin())
        m = l.project(shapely.Point(q))
        d = m if abs(m - s[k]) < 3 else s[k]
        low = d + 4
        out.append((d, float(np.hypot(*(at(line, far, [d])[0] - q)))))
    return out


def drivable(times, dist):
    out = times[:1]
    for t, a, b in zip(times[1:], dist, dist[1:]):
        d = b - a
        out.append(max(t, out[-1] + math.ceil(3 + (2 * math.sqrt(d / 1.3) if d < 197 else d / 16 + 12.3))))
    moved.update(b - a for a, b in zip(times, out) if b > a)
    return out


def build(day):
    z = zipfile.ZipFile(ZIP)
    calendar, changes = list(table(z, "calendar")), list(table(z, "calendar_dates"))
    date = lambda s: datetime.datetime.strptime(s, "%Y%m%d").date()
    first, last = date(min(c["start_date"] for c in calendar)), date(max(c["end_date"] for c in calendar))
    days = [(covered(d, first, last), shift) for d, shift in ((day, 0), (day - datetime.timedelta(1), -86400))]
    on = [(services(calendar, changes, d), shift) for d, shift in days]
    routes = {r["route_id"]: (r["route_short_name"], int(r["route_type"])) for r in table(z, "routes")}
    trips = {r["trip_id"]: r for r in table(z, "trips") if any(r["service_id"] in s for s, _ in on)}
    spot = {
        r["stop_id"]: (r["stop_name"], float(r["stop_lon"]), float(r["stop_lat"]), r["stop_code"])
        for r in table(z, "stops")
    }
    ids = list(spot)
    xy = np.array(local([spot[i][1:3] for i in ids]))
    spot = {i: (spot[i][0], p, spot[i][3]) for i, p in zip(ids, xy)}
    want = {t["shape_id"] for t in trips.values()}
    shapes = collections.defaultdict(list)
    for r in table(z, "shapes"):
        if r["shape_id"] in want:
            shapes[r["shape_id"]].append(
                (int(r["shape_pt_sequence"]), float(r["shape_pt_lon"]), float(r["shape_pt_lat"]))
            )
    lines = {}
    for k, p in shapes.items():
        l = np.array(local([q[1:] for q in sorted(p)]))
        if np.hypot(*l.T).min() < REACH:
            lines[k] = l
    trips = {k: t for k, t in trips.items() if t["shape_id"] in lines}
    calls = collections.defaultdict(list)
    f = z.open("stop_times.txt")
    head = f.readline().decode("utf-8-sig").strip().split(",")
    c = [
        head.index(n)
        for n in ("trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence", "shape_dist_traveled")
    ]
    for row in f:
        r = row.split(b",", 1)[0].decode()
        if r in trips:
            v = row.decode().rstrip("\r\n").split(",")
            calls[r].append((int(v[c[4]]), clock(v[c[1]]), clock(v[c[2]]), v[c[3]], float(v[c[5]] or 0)))
    ways = network()
    net = [shapely.LineString(w[9]) for w in ways]
    tree = shapely.STRtree(net)
    cuts = {}
    paths = []
    runs = {}
    names = {}
    used = {}
    halts = {}
    out = []
    blocks = {}
    far_off = collections.Counter()
    for trip, t in trips.items():
        rail = routes[t["route_id"]][1] != 3
        rows = sorted(calls[trip])
        inside = [k for k, r in enumerate(rows) if np.hypot(*spot[r[3]][1]) < REACH]
        if rail or not inside:
            continue
        a, b = max(0, inside[0] - 1), min(len(rows) - 1, inside[-1] + 1)
        part = rows[a : b + 1]
        key = (t["shape_id"], tuple(r[3] for r in part))
        if len(part) < 2:
            continue
        if key not in cuts:
            line = lines[t["shape_id"]]
            far = along(line)
            l = shapely.LineString(line)
            guess = [r[4] * far[-1] / max(rows[-1][4], 1) for r in part]
            put = stops(line, [spot[r[3]][1] for r in part], guess)
            lo, hi = max(0, put[0][0] - 20), min(far[-1], put[-1][0] + 25)
            s = np.unique(np.r_[lo, far[(far > lo) & (far < hi)], hi])
            made = drive(at(line, far, s), ways, net, tree)
            if made is None:
                cuts[key] = None
                continue
            fine, flag = made
            mine = stops(fine, [spot[r[3]][1] for r in part], [d - lo for d, _ in put])
            far_off.update(min(20, int(o)) for _, o in mine)
            paths.append((fine, flag))
            cuts[key] = (len(paths) - 1, [d for d, _ in mine])
        if cuts[key] is None:
            continue
        path, dist = cuts[key]
        sign = names.setdefault(t["trip_headsign"], len(names))
        route = used.setdefault(routes[t["route_id"]][0], len(used))
        at_ = [halts.setdefault(r[3], len(halts)) for r in part]
        dist10 = [round(d * 10) for d in dist]
        run = runs.setdefault(
            (path, route, sign, *[v for pair in zip(at_, np.diff(dist10, prepend=0).tolist()) for v in pair]), len(runs)
        )
        go = drivable([r[1] for r in part], dist)
        for s, shift in on:
            if t["service_id"] in s and go[-1] + shift >= 0 and go[0] + shift <= 86400:
                out.append(
                    [
                        run,
                        blocks.setdefault((t["block_id"], shift), len(blocks)),
                        int(trip),
                        go[0] + shift,
                        *np.diff(go).tolist(),
                    ]
                )
    out.sort(key=lambda r: r[3])
    note = "" if days[0][0] == day else f"The timetable covers {first} to {last}, so {day} is shown with {days[0][0]}."
    deci = lambda p: np.diff(np.round(p * 10).astype(int), axis=0, prepend=[[0, 0]]).ravel().tolist()
    edge = lambda f: np.flatnonzero(np.diff(np.r_[False, f, False])).tolist()
    return {
        "day": str(day),
        "like": str(days[0][0]),
        "night": str(days[1][0]),
        "note": note,
        "routes": list(used),
        "signs": list(names),
        "stops": [
            [round(float(spot[i][1][0]), 1), round(float(spot[i][1][1]), 1), spot[i][0], spot[i][2]] for i in halts
        ],
        "paths": [{"at": deci(p), "up": edge(f == 1), "under": edge(f == 2)} for p, f in paths],
        "runs": [list(r) for r in runs],
        "trips": out,
        "trains": trains.build(z, table, on, clock, spot),
    }, far_off


building = threading.Lock()


@functools.lru_cache(2)
def kept(day):
    f = HERE / f"cache/buses9_{day}.json"
    with building:
        if not f.exists():
            k = HERE / f"cache/tmp_buses_{os.getpid()}"
            k.write_text(json.dumps(build(day)[0], separators=(",", ":")))
            os.replace(k, f)
    return f.read_bytes()


def buses():
    return kept(datetime.datetime.now(zoneinfo.ZoneInfo("America/Toronto")).date())


FEED = "https://yowbus.ca/api/vehicles"
EVERY = 30
seen = {"asked": -1e9, "cars": []}
gate = threading.Lock()


def pack(vehicles):
    cars = [
        v for v in vehicles if v.get("trip_id", "").isdigit() and v.get("lat") and v.get("lon") and v.get("updated_at")
    ]
    if not cars:
        return []
    xy = np.array(local([(v["lon"], v["lat"]) for v in cars]))
    when = lambda v: int(datetime.datetime.fromisoformat(v["updated_at"]).timestamp())
    return [
        [int(v["trip_id"]), round(float(x), 1), round(float(y), 1), when(v)]
        for v, (x, y) in zip(cars, xy)
        if math.hypot(x, y) < REACH + 600
    ]


def live():
    with gate:
        if time.monotonic() - seen["asked"] >= EVERY:
            seen["asked"] = time.monotonic()
            try:
                with urllib.request.urlopen(urllib.request.Request(FEED, headers=AG), timeout=8) as r:
                    seen["cars"] = pack(json.loads(r.read(3_000_000))["vehicles"])
            except (OSError, ValueError, KeyError) as e:
                print("no live buses", repr(e)[:160], flush=True)
        return json.dumps({"now": int(time.time()), "cars": seen["cars"]}, separators=(",", ":")).encode()


if __name__ == "__main__":
    import gzip

    t = time.time()
    d, off = build(datetime.datetime.now(zoneinfo.ZoneInfo("America/Toronto")).date())
    b = json.dumps(d, separators=(",", ":")).encode()
    print(
        round(time.time() - t, 1),
        "s",
        d["day"],
        d["like"],
        d["night"],
        d["note"],
        len(d["routes"]),
        "routes",
        len(d["signs"]),
        "signs",
        len(d["paths"]),
        "paths",
        len(d["runs"]),
        "runs",
        len(d["trips"]),
        "trips",
        len(d["stops"]),
        "stops",
        round(len(b) / 1e3),
        "kB",
        round(len(gzip.compress(b)) / 1e3),
        "kB packed",
    )
    print({k: round(len(json.dumps(v, separators=(",", ":"))) / 1e3) for k, v in d.items()})
    print("metres from pole to path", sorted(off.items()))
    print("stops moved later, by seconds", sorted(moved.items()))
