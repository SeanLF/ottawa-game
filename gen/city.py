import json, math, heapq, collections, base64, gzip, time, numpy as np, shapely
from shapely.geometry import *
from shapely.ops import unary_union, polygonize, linemerge
from shapely import affinity
from shapely.strtree import STRtree

T0 = time.time()
rng = np.random.default_rng(3000)


def log(*a):
    print(f"{time.time() - T0:5.1f}s", *a, flush=True)


LA0, LO0 = 45.4248, -75.6990
MX = math.cos(math.radians(45.42)) * 111320
MY = 111132  # metres, x east, z south, origin Parliament
P = lambda la, lo: ((lo - LO0) * MX, (LA0 - la) * MY)
L = lambda f: json.load(open(f"osm/{f}.json"))["elements"]
pts = lambda g: [P(p["lat"], p["lon"]) for p in g if p]


def poly(e):
    if e["type"] == "way":
        g = pts(e["geometry"])
        return Polygon(g).buffer(0) if len(g) > 3 and g[0] == g[-1] else None
    ms = [m for m in e["members"] if m.get("geometry") and len(m["geometry"]) > 1]
    o = [LineString(pts(m["geometry"])) for m in ms if m["role"] != "inner"]
    i = [LineString(pts(m["geometry"])) for m in ms if m["role"] == "inner"]
    a = unary_union(list(polygonize(unary_union(o)))) if o else None
    return a.difference(unary_union(list(polygonize(unary_union(i))))) if a is not None and i else a


FR = box(-23000, -14500, 23000, 22000)
FT = box(-15400, -10900, 13400, 14400)
polys = lambda g, mn=0: [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area > mn]
W = L("water")
water = (
    unary_union(
        [a for a in (poly(e) for e in W if e["tags"].get("natural") == "water") if a is not None and a.area > 4000]
        + [
            LineString(pts(e["geometry"])).buffer(17)
            for e in W
            if e["type"] == "way" and e["tags"].get("name") in ("Rideau Canal", "Canal Rideau")
        ]
    )
    .buffer(0)
    .intersection(FR)
    .simplify(2.5)
)
G = L("green")
by = {e["id"]: e for e in G}
belt = poly(by[7804906]).intersection(FR)
gpark = poly([e for e in L("park") if e["id"] == 39285217][0]).intersection(FR)
farm = unary_union([poly(e) for e in G if e["tags"].get("name") == "Central Experimental Farm" and poly(e) is not None])
parks0 = unary_union(
    [a for a in (poly(e) for e in G if e["tags"].get("leisure") == "park") if a is not None and a.area > 2500]
    + [
        a
        for a in (poly(e) for e in L("paths") if e["tags"].get("natural") == "wood")
        if a is not None and a.area > 8000
    ]
).buffer(0)
log("loaded")
# --- city limits: inside the Greenbelt, plus the Quebec shore below Gatineau Park
on = Polygon(
    [
        P(*p)
        for p in [
            (45.372, -75.822),
            (45.352, -75.842),
            (45.338, -75.830),
            (45.328, -75.800),
            (45.316, -75.770),
            (45.316, -75.725),
            (45.326, -75.695),
            (45.337, -75.675),
            (45.338, -75.635),
            (45.345, -75.605),
            (45.372, -75.588),
            (45.398, -75.580),
            (45.425, -75.575),
            (45.447, -75.562),
            (45.463, -75.572),
            (45.4735, -75.60),
            (45.466, -75.655),
            (45.452, -75.695),
            (45.432, -75.701),
            (45.4235, -75.708),
            (45.4185, -75.73),
            (45.405, -75.757),
            (45.392, -75.785),
        ]
    ]
)
qc = Polygon(
    [
        P(*p)
        for p in [
            (45.394, -75.800),
            (45.412, -75.795),
            (45.432, -75.785),
            (45.452, -75.772),
            (45.470, -75.748),
            (45.487, -75.720),
            (45.493, -75.680),
            (45.4965, -75.600),
            (45.470, -75.600),
            (45.4655, -75.66),
            (45.452, -75.695),
            (45.432, -75.701),
            (45.4235, -75.708),
            (45.4185, -75.73),
            (45.405, -75.757),
        ]
    ]
)
limit = (
    unary_union([on.difference(belt), qc]).difference(gpark).intersection(box(-13500, -8200, 11000, 12500)).buffer(0)
)
limit = unary_union(polys(limit.buffer(-90).buffer(90), 4e5))
print("ON bounds", [round(b) for b in on.bounds], "limit km2", limit.area / 1e6)
# --- transit geometry
net = {}
exec(open("net.py").read(), net)
ST = net["ST"]
S = {k: P(*v) for k, v in ST.items()}
LN = {l[0]: l for l in net["LINES"]}
LN["M2"][4].append("Airport")
LN["M2"] = (*LN["M2"][:2], "Mont-Bleu – Airport", *LN["M2"][3:])
hubs = [s for l in ("M1", "M2", "M3", "O") for s in LN[l][4]]
hubs = list(dict.fromkeys(hubs))
R = [e for e in L("roads") if e["tags"]["highway"] in ("primary", "secondary", "tertiary")]
g = collections.defaultdict(dict)
for e in R:
    c = [(round(x), round(z)) for x, z in pts(e["geometry"])]
    for a, b in zip(c, c[1:]):
        d = math.dist(a, b)
        if d:
            g[a][b] = d
            g[b][a] = d
N = list(g)
nt = STRtree([Point(n) for n in N])
for n in [n for n in N if len(g[n]) == 1]:
    for k in nt.query(Point(n).buffer(90)):
        m = N[k]
        d = math.dist(n, m)
        if m != n and m not in g[n]:
            g[n][m] = d * 1.6
            g[m][n] = d * 1.6


def dij(s):
    D = {s: 0}
    pr = {}
    q = [(0, s)]
    while q:
        d, u = heapq.heappop(q)
        if d > D[u] or d > 16000:
            continue
        for v, w in g[u].items():
            if d + w < D.get(v, 1e18):
                D[v] = d + w
                pr[v] = u
                heapq.heappush(q, (d + w, v))
    return D, pr


# --- blocks from the real street grid
loc = L("local")
sl = [
    LineString(pts(e["geometry"]))
    for e in loc + L("roads")
    if len(e["geometry"]) > 1 and e["tags"]["highway"] != "motorway"
]
tr = STRtree(sl)
sl = [sl[i] for i in tr.query(limit, predicate="intersects")]
faces = list(
    polygonize(
        unary_union(
            sl
            + [limit.boundary if limit.geom_type == "Polygon" else MultiLineString([q.exterior for q in polys(limit)])]
        )
    )
)
log("faces", len(faces))
# wild corridors: least-cost paths from the countryside to the rivers, cheap through existing parks
gs = 100
gx = np.arange(-11400, 11000, gs)
gz = np.arange(-6000, 12300, gs)
XX, ZZ = np.meshgrid(gx, gz)
bigw = unary_union(polys(water, 2e5)).buffer(20)
isw = shapely.contains_xy(bigw, XX, ZZ)
ing = shapely.contains_xy(limit.buffer(60), XX, ZZ)
inp = shapely.contains_xy(parks0.union(farm).buffer(40), XX, ZZ)
cost = np.where(inp, 0.3, 1.0) + rng.random(XX.shape) * 0.5
core_ = np.hypot(XX - 300, ZZ - 900) < 1900
cost[core_] *= 2.5
DD = np.full(XX.shape, np.inf)
pv = {}
hq = []
for j, i in zip(*np.where(isw)):
    DD[j, i] = 0
    hq.append((0.0, j, i))
heapq.heapify(hq)
while hq:
    d, j, i = heapq.heappop(hq)
    if d > DD[j, i]:
        continue
    for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
        y, x = j + a, i + b
        if 0 <= y < len(gz) and 0 <= x < len(gx) and ing[y, x] and not isw[y, x]:
            n = d + cost[y, x] * (1.414 if a and b else 1)
            if n < DD[y, x]:
                DD[y, x] = n
                pv[y, x] = (j, i)
                heapq.heappush(hq, (n, y, x))
gates = []
for q in polys(limit):
    e = q.exterior
    for s_ in np.arange(400, e.length, 1900):
        p = e.interpolate(s_)
        if bigw.distance(p) > 900 and (belt.distance(p) < 700 or gpark.distance(p) < 500 or True):
            gates.append(p)
WILD = []
wp_ = []
for p in gates:
    j = int(round((p.y - gz[0]) / gs))
    i = int(round((p.x - gx[0]) / gs))
    cand_ = [
        (DD[y, x], y, x)
        for y in range(max(0, j - 3), min(len(gz), j + 4))
        for x in range(max(0, i - 3), min(len(gx), i + 4))
        if np.isfinite(DD[y, x])
    ]
    if not cand_:
        continue
    _, y, x = min(cand_, key=lambda c: math.hypot(gx[c[2]] - p.x, gz[c[1]] - p.y))
    k = (y, x)
    q = [(p.x, p.y)]
    while k in pv:
        q.append((gx[k[1]], gz[k[0]]))
        k = pv[k]
        if wp_ and unary_union(wp_).distance(Point(q[-1])) < 60:
            break
    q.append((gx[k[1]], gz[k[0]]))
    a = np.array(q)
    if len(a) < 7:
        continue
    for _ in range(6):
        a[1:-1] = (a[:-2] + 2 * a[1:-1] + a[2:]) / 4
    l = LineString(a)
    n = int(l.length / 20)
    b = shapely.get_coordinates(shapely.line_interpolate_point(l, np.linspace(0, l.length, n)))
    t_ = np.gradient(b, axis=0)
    t_ /= np.hypot(*t_.T)[:, None] + 1e-9
    s_ = np.arange(n) * 20
    ph = rng.random() * 6
    amp = np.sin(np.linspace(0, math.pi, n)) ** 0.4 * (17 * np.sin(s_ / 95 + ph) + 11 * np.sin(s_ / 41 + ph * 2))
    b = b + np.column_stack([-t_[:, 1], t_[:, 0]]) * amp[:, None]
    WILD.append(LineString(b))
    wd = 36 + 12 * np.sin(s_ / 230 + ph)
    wp_.append(unary_union([Point(*v).buffer(w_) for v, w_ in zip(b, wd)]).simplify(2))
wild_ = unary_union(wp_).intersection(limit).difference(water.buffer(6)).buffer(0)
print("corridors", len(WILD), "km", sum(l.length for l in WILD) / 1000, "km2", wild_.area / 1e6)
parks0 = unary_union([parks0, wild_]).buffer(0)
LM = [
    (e["tags"]["name"], poly(e))
    for e in L("land")
    if not any(k in e["tags"]["name"] for k in ("Bay ", "100 ", "570", "Five", "50 ", "Building", "Esplanade"))
]
hill = Polygon(
    [
        P(*p)
        for p in [
            (45.4222, -75.7029),
            (45.4236, -75.7051),
            (45.4262, -75.7022),
            (45.4266, -75.6990),
            (45.4249, -75.6958),
            (45.4229, -75.6975),
        ]
    ]
)
lawn = hill.union(Point(P(45.4241, -75.6955)).buffer(48)).union(
    Polygon([P(*p) for p in [(45.3992, -75.6862), (45.4006, -75.6830), (45.3985, -75.6812), (45.3970, -75.6845)]])
)
parks0 = unary_union([parks0, lawn]).buffer(0)
hard = unary_union(
    [water.buffer(22), farm, unary_union([p for _, p in LM]).buffer(16), parks0.intersection(limit)]
).buffer(0)
hp = polys(hard)
ht = STRtree(hp)
lp = shapely.prepared.prep(limit)
# districts: id, name, latitude, longitude, radius, lot width range, storeys, pavement instead of grass in the blocks
DIST = [
    ("ByWard Market", 45.4285, -75.6915, 520, (5.5, 10), 4.2, 1),
    ("Sandy Hill", 45.4225, -75.6805, 540, (8, 16), 5, 0),
    ("Vieux-Hull", 45.4285, -75.7150, 470, (6, 12), 4.6, 1),
    ("LeBreton Flats", 45.4140, -75.7150, 470, (9, 18), 5.6, 1),
    ("Little Italy", 45.4060, -75.7090, 540, (6, 11), 4.4, 1),
    ("The Glebe", 45.4010, -75.6900, 640, (7, 13), 4, 0),
    ("Hintonburg", 45.4035, -75.7275, 500, (7, 14), 4.6, 1),
    ("Westboro", 45.3925, -75.7545, 520, (6, 12), 4.3, 1),
    ("Vanier", 45.4385, -75.6640, 540, (7, 13), 4.6, 0),
    ("Old Ottawa South", 45.3915, -75.6830, 430, (7, 13), 3.8, 0),
]
DP = np.array([P(d[1], d[2]) for d in DIST])
DR = np.array([d[3] for d in DIST])


def dist_of(x, z):
    r = np.hypot(DP[:, 0] - x, DP[:, 1] - z) / DR
    k = int(r.argmin())
    return k if r[k] < 1 else -1


def split(q, gap=7, mx=8000):
    if q.area < mx:
        return [q]
    r = q.minimum_rotated_rectangle
    c = list(r.exterior.coords)
    a, b = (c[0], c[1]), (c[1], c[2])
    if math.dist(*a) < math.dist(*b):
        a, b = b, a
    ux, uz = (b[1][0] - b[0][0]), (b[1][1] - b[0][1])
    m = ((a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2)
    ln = LineString([(m[0] - ux * 2, m[1] - uz * 2), (m[0] + ux * 2, m[1] + uz * 2)]).buffer(gap / 2, cap_style=2)
    o = []
    for p in polys(q.difference(ln), 500):
        o += split(p, gap, mx) if p.area < q.area * 0.98 else [p]
    return o


blocks = []
green = []
for f in faces:
    if f.area < 900 or not lp.contains(f.representative_point()):
        continue
    k = ht.query(f, predicate="intersects")
    if len(k):
        f = f.difference(unary_union([hp[i] for i in k]))
    for q in polys(f.buffer(-7.5, join_style=2).simplify(3), 700):
        k_ = dist_of(q.centroid.x, q.centroid.y)
        for b in split(q, 5, 2500) if k_ >= 0 else split(q):
            b = b.buffer(-2.5).buffer(2.5, join_style=2).simplify(2.5)
            for b in polys(b, 650):
                blocks.append(Polygon(b.exterior))
log("blocks", len(blocks))
C = np.array([b.representative_point().coords[0] for b in blocks])
DI = np.array([dist_of(*c) for c in C])
A = np.array([b.area for b in blocks])
# the 300 m rule: wherever no park is within 300 m, one block becomes one
pt = STRtree(polys(parks0, 5000) + polys(farm) + polys(gpark) + polys(belt))
pg = pt.geometries
idx, dist = pt.query_nearest(shapely.points(C), return_distance=True, all_matches=False)
dp = dist.copy()
isp = np.zeros(len(blocks), bool)
for i in np.argsort(-dp + rng.random(len(dp)) * 60):
    if dp[i] > 240 and 3000 < A[i]:
        isp[i] = 1
        dp = np.minimum(dp, np.maximum(0, np.hypot(*(C - C[i]).T) - math.sqrt(A[i]) / 2))
log("new parks", (isp == 1).sum(), "within 300m", (dp[isp == 0] < 300).mean())
# market squares: small blocks on main streets, about one per neighbourhood
main = unary_union([LineString(pts(e["geometry"])) for e in R]).intersection(limit)
shapely.prepare(main)
dm = shapely.distance(shapely.points(C), main)
sq = []
for i in np.argsort(rng.random(len(blocks)) + (dm > 75) * 9):
    if dm[i] > 75:
        break
    if (
        not isp[i]
        and (1500 if DI[i] >= 0 else 2400) < A[i] < 9000
        and all((C[i][0] - C[j][0]) ** 2 + (C[i][1] - C[j][1]) ** 2 > (300 if DI[i] >= 0 else 820) ** 2 for j in sq)
    ):
        sq.append(i)
isp = isp.astype(int)
isp[sq] = 2
print("squares", len(sq))
TERM0 = [k for k in S if lp.contains(Point(S[k]))]
# --- more metro: smooth tunnel lines, chosen one by one for the residents not yet within 600 m of a station
import re as re_

named = [e for e in R if "name" in e["tags"]]
ng = [LineString(pts(e["geometry"])) for e in named]
nst = STRtree(ng)
taken = set(hubs)


def label(x, z):
    q = nst.query(Point(x, z).buffer(900))
    q = sorted(q, key=lambda i: ng[i].distance(Point(x, z)))
    for i in q:
        n = re_.sub(
            r"\b(Avenue|Road|Drive|Street|Boulevard|Parkway|Crescent|Way|Place|Private|Terrace|East|West|North|South|Est|Ouest|Nord|Sud|Rue|Chemin|Montée|Promenade|Autoroute|Pont)\b",
            "",
            named[i]["tags"]["name"],
        )
        n = re_.sub(r"^\s*(de la|de l'|du|des|de|d')\s*", "", n.strip(), flags=re_.I).strip(" -")
        n = n[:1].upper() + n[1:]
        if len(n) > 2 and n not in taken and n not in S:
            taken.add(n)
            return n
    return None


wA = np.where(isp > 0, 0, A) * np.where(np.hypot(C[:, 0] - 300, C[:, 1] - 500) < 2300, 1.7, 1)
SP = [S[h] for h in hubs]
cvd = np.hypot(C[:, 0, None] - np.array(SP)[:, 0], C[:, 1, None] - np.array(SP)[:, 1]).min(1) < 600
ctm = STRtree(shapely.points(C))
cd = []
pb = wA / wA.sum()
for _ in range(1500):
    a, b, m = C[rng.choice(len(C), 3, p=pb)]
    L0 = math.dist(a, b)
    if not 8000 < L0 < 21000:
        continue
    m = (a + b) / 2 + (m - (a + b) / 2) * 0.45
    if rng.random() < 0.45:
        m = np.array(SP[rng.integers(len(SP))])
    tt = np.linspace(0, 1, 60)[:, None]
    cur = (1 - tt) ** 2 * a + 2 * tt * (1 - tt) * (2 * m - (a + b) / 2) + tt**2 * b
    l = LineString(cur)
    if l.length > 1.35 * L0 or l.length > 23000:
        continue
    p = shapely.get_coordinates(
        shapely.line_interpolate_point(l, np.linspace(0, l.length, max(5, round(l.length / 950))))
    )
    p = p[shapely.contains_xy(limit, p[:, 0], p[:, 1])]
    if len(p) < 7:
        continue
    cd.append((l.length, p, np.unique(ctm.query(shapely.points(p), predicate="dwithin", distance=600)[1])))
XM = []
while len(XM) < 11:
    k = max(range(len(cd)), key=lambda i: wA[cd[i][2]][~cvd[cd[i][2]]].sum() / (cd[i][0] + 2500))
    le, p, q = cd[k]
    names = []
    if wA[q][~cvd[q]].sum() < wA.sum() * 0.008:
        break
    allS = [(h, S[h]) for h in hubs]
    for x, z in p:
        h, d = min(((h, math.dist(s, (x, z))) for h, s in allS), key=lambda t: t[1])
        if d < 480:
            if h not in names:
                names.append(h)
            continue
        g_ = ng[nst.nearest(Point(x, z))]
        s_ = g_.interpolate(g_.project(Point(x, z)))
        x, z = (s_.x, s_.y) if s_.distance(Point(x, z)) < 260 else (x, z)
        n = label(x, z)
        if n:
            S[n] = (x, z)
            hubs.append(n)
            names.append(n)
    cvd[q] = 1
    XM.append(names)
    cd.pop(k)
NEW = len(hubs) - len(SP)
print("new metro lines", len(XM), "stations", len(hubs), "covered", wA[cvd].sum() / wA.sum())
H = np.array([S[h] for h in hubs])
_d = np.sqrt(((C[:, None] - H[None]) ** 2).sum(-1))
dhs = _d.min(1)
dh = np.minimum(_d[:, : len(SP)].min(1), _d[:, len(SP) :].min(1) + 170)
del _d
# a cultural place beside every station
KIND = [
    "Cinema",
    "Public baths",
    "Music hall",
    "Library",
    "Theatre",
    "Rink and pool",
    "Gallery",
    "Karaoke and arcade",
    "Dance hall",
]
VEN = []
for j, h in enumerate(hubs):
    d = (
        np.hypot(*(C - H[j]).T)
        + (isp > 0) * 1e5
        + ((A < 1700) | (A > 8000)) * 1e5
        + (np.hypot(C[:, 0], C[:, 1]) < 420) * 1e5
    )
    i = int(d.argmin())
    if d[i] > 520:
        continue
    q = shapely.maximum_inscribed_circle(blocks[i], 3)
    rr = min(27, q.length - 5)
    if rr < 13:
        continue
    isp[i] = 3
    VEN.append([KIND[j * 4 % 9], j * 4 % 9, round(q.coords[0][0]), round(q.coords[0][1]), round(rr), h, i])
print("venues", len(VEN))
dc = np.hypot(C[:, 0] - 300, C[:, 1] - 500)
dhl = np.hypot(C[:, 0] + 1100, C[:, 1] + 400)
dc = np.minimum(dc, dhl + 500)
# --- tram lines, chosen greedily to put homes within 400 m
w = np.where(isp > 0, 0, A * (1.6 * (dc < 2300) + 1.4 * (dh < 650) + 1))
term = TERM0
for i in rng.choice(len(C), 62, replace=False, p=w / w.sum()):
    S[f"~{i}"] = tuple(C[i])
    term.append(f"~{i}")
tn = {k: N[nt.nearest(Point(S[k]))] for k in term}
cand = []
for i, a in enumerate(term):
    D, pr = dij(tn[a])
    for b in term[i + 1 :]:
        t = tn[b]
        if 5000 < D.get(t, 0) < 15000 and D[t] < 1.75 * math.dist(S[a], S[b]) + 500:
            p = [t]
            while p[-1] != tn[a]:
                p.append(pr[p[-1]])
            cand.append((a, b, D[t], p[::-1]))
ct = STRtree(shapely.points(C))
cov = np.zeros(len(C), bool)
trams = []
used = set()
cs = [(a, b, d, p, ct.query(LineString(p).buffer(400), predicate="intersects")) for a, b, d, p in cand]
while len(trams) < 74:
    best = max(
        cs,
        key=lambda c: (
            w[c[4]][~cov[c[4]]].sum()
            / (c[2] + 2500)
            * (1.25 if "Union Station" in c[:2] or "Parliament" in c[:2] else 1)
        ),
    )
    gain = w[best[4]][~cov[best[4]]].sum()
    if gain < w.sum() * 0.0012:
        break
    trams.append(best)
    cov[best[4]] = 1
log(
    "tram candidates",
    len(cand),
    "chosen",
    len(trams),
    "route km",
    sum(t[2] for t in trams) / 1000,
    "coverage400",
    w[cov].sum() / w.sum(),
)
tl = [LineString(t[3]).simplify(2.5).intersection(FR) for t in trams]
for t in trams:
    pass
tramU = unary_union(tl)
track = tramU.length
# --- lots around courtyards
B = []
info = []
TR = []
CONE = [(Point(P(45.4248, -75.6998)).buffer(650))]


def add(x, z, l, d, a, h, mans, style, bid):
    B.append((x, z, l, d, a % (2 * math.pi), h, mans, style, bid))


res = []
gfa_tot = 0
GATE = {}
for i, b in enumerate(blocks):
    if isp[i]:
        info.append((0, 0))
        continue
    core = dc[i] < 2300
    hub = dh[i] < 650
    far = min(1, max(0, (dc[i] - 3000) / 7000))
    st = 7 if core else 7.5 - 2 * dh[i] / 650 if hub else 5.9 - 0.3 * far
    c = np.array(b.exterior.coords)[:-1]
    if not b.exterior.is_ccw:
        c = c[::-1]
    inr = shapely.maximum_inscribed_circle(b, 4).length
    dep = min(12.5, inr * 0.96)
    n = len(c)
    gf = 0
    dd = DI[i]
    palette = 4 + dd if dd >= 0 else 0 if core else 1 if hub else 2
    wr = (11, 25)
    if dd >= 0:
        st = DIST[dd][5] + (1.2 if core else 0)
        wr = DIST[dd][4]
        dep = min(10.5, inr * 0.96)
    # two gateways on opposite sides, so every garden is a public way through
    gate = {}
    if inr > 14:
        el = np.hypot(*(np.roll(c, -1, 0) - c).T)
        mids = (np.roll(c, -1, 0) + c) / 2
        o_ = np.argsort(-el)
        e1 = o_[0]
        e2 = max(
            range(n), key=lambda j: (el[j] > 24) * (np.hypot(*(mids[j] - mids[e1])) + 0.4 * el[j]) if j != e1 else -1
        )
        if el[e2] > 24:
            gate = {e1: None, e2: None}
    for j in range(n):
        p, q = c[j], c[(j + 1) % n]
        o = c[j - 1]
        r = c[(j + 2) % n]
        e = q - p
        ln = np.hypot(*e)
        if ln < 8:
            continue
        u = e / ln
        nr = np.array([-u[1], u[0]])  # inward for ccw

        def trim(v):
            v = v / np.hypot(*v)
            cs_ = float(u @ v) if 0 else v
            return v

        v0 = (o - p) / max(1e-6, np.hypot(*(o - p)))
        v1 = (r - q) / max(1e-6, np.hypot(*(r - q)))
        a0 = math.acos(max(-1, min(1, float(u @ v0))))
        a1 = math.acos(max(-1, min(1, float(-u @ v1))))
        s0 = dep / math.tan(a0) if a0 < 1.45 and v0 @ nr > 0 else 0
        s1 = dep / math.tan(a1) if a1 < 1.45 and v1 @ nr > 0 else 0
        t = s0
        end = ln - s1
        if end - t < 7:
            continue
        k = max(1, round((end - t) / rng.uniform(*wr)))
        step = (end - t) / k
        for m in range(k):
            if j in gate and gate[j] is None and k > 1 and m == k // 2:
                gate[j] = p + u * (t + (m + 0.5) * step)
                continue
            if step > 9 and rng.random() < 0.03 and k > 3:
                continue
            fl = max(3, round(st + rng.normal(0, 1.25)))
            h = fl * 3.3 + 1.2
            mid = p + u * (t + (m + 0.5) * step) + nr * dep / 2
            mans = 3.2 if rng.random() < (0.3 if core else 0.12) else 0
            add(mid[0], mid[1], step, dep, math.atan2(u[1], u[0]), h, mans, palette * 8 + rng.integers(0, 8), i)
            gf += step * dep * 0.86 * (fl + (0.7 if mans else 0))
    # stepped towers beside metro and Ring stations, kept out of the view of Parliament
    if (
        hub
        and dd < 0
        and dh[i] < 330
        and inr > 21
        and not CONE[0].contains(Point(C[i]))
        and math.hypot(*C[i]) > 1500
        and rng.random() < 0.75
    ):
        cc = shapely.maximum_inscribed_circle(b, 3).coords[0]
        an = rng.uniform(0, 3.14)
        sz = min(34, inr * 0.95)
        h = 0
        fl = int(rng.integers(18, 34))
        for q, (f, sc) in enumerate([(0.45, 1), (0.75, 0.78), (1, 0.56)]):
            add(cc[0], cc[1], sz * sc, sz * sc * 0.8, an, fl * f * 3.4, 0, 24 + int(rng.integers(0, 4)), i)
            gf += 0
        gf += sz * sz * 0.8 * fl * 0.72
    gp = [v for v in gate.values() if v is not None]
    if len(gp) == 2:
        GATE[i] = [*gp[0], *gp[1]]
    info.append((gf, st))
    gfa_tot += gf
gf = np.array([f for f, _ in info])
homes = gf * 0.62 / 88
pop = homes * 2.15
# shops only where people pass: main and tram streets, station centres, lively districts, a few corners; elsewhere homes
bm = np.array([(b[0], b[1], b[8]) for b in B])
bi_ = bm[:, 2].astype(int)
sg_ = [
    LineString(p)
    for g_ in (main, tramU)
    for l_ in getattr(g_, "geoms", [g_])
    for p in zip(l_.coords, list(l_.coords)[1:])
]
mt_ = STRtree(sg_)
sh = mt_.query_nearest(shapely.points(bm[:, :2]), return_distance=True, all_matches=False)[1]
log("street distances", len(sg_))
dq = DI[bi_]
rr_ = rng.random(len(B))
shop_ = (sh < 25) | (dhs[bi_] < 230) | np.isin(dq, [0, 2, 4, 7]) | ((dq >= 0) & (rr_ < 0.5)) | (rr_ < 0.05)
B = [b if s_ else (*b[:7], int(b[7]) + 128, b[8]) for b, s_ in zip(B, shop_)]
shopshare = shop_.mean()
print("ground floors with shops", shopshare)
# a roofed shopping street at each station, as in Japan
ARC = []
tt_ = STRtree([LineString(p) for l_ in getattr(tramU, "geoms", [tramU]) for p in zip(l_.coords, list(l_.coords)[1:])])
for h in H:
    best = None
    for i in np.where((np.hypot(*(C - h).T) < 330) & (isp == 0))[0]:
        c = np.array(blocks[i].exterior.coords)
        for p_, q_ in zip(c, c[1:]):
            l_ = math.dist(p_, q_)
            if 42 < l_ < 120 and (best is None or l_ > best[0]):
                m_ = (p_ + q_) / 2
                n_ = np.array([q_[1] - p_[1], p_[0] - q_[0]]) / l_
                if n_ @ (m_ - C[i]) < 0:
                    n_ = -n_
                o_ = m_ + n_ * (3.5 if DI[i] >= 0 else 5)
                if not len(tt_.query(Point(*o_), predicate="dwithin", distance=9)) and not shapely.contains_xy(
                    water, *o_
                ):
                    best = (l_, o_, math.atan2(q_[0] - p_[0], q_[1] - p_[1]))
    if best:
        ARC.append([round(best[1][0], 1), round(best[1][1], 1), round(best[2], 3), round(best[0] - 6)])
print("arcades", len(ARC))
log(
    "lots",
    len(B),
    "GFA Mm2",
    gfa_tot / 1e6,
    "homes",
    homes.sum(),
    "pop",
    pop.sum(),
    "city km2",
    limit.difference(water).area / 1e6,
    "density",
    pop.sum() / (limit.difference(water).area / 1e6),
)
print(
    "coverage by people: tram400",
    pop[cov].sum() / pop.sum(),
    "park300",
    pop[dp < 300].sum() / pop.sum(),
    "metro650",
    pop[dhs < 650].sum() / pop.sum(),
)


def ring(q, dep, h, m, style, mn=6):
    c = np.array(q.simplify(2).exterior.coords)[:-1]
    if not q.exterior.is_ccw:
        c = c[::-1]
    for p, q_ in zip(c, np.roll(c, -1, 0)):
        e = q_ - p
        ln = np.hypot(*e)
        if ln < mn:
            continue
        u = e / ln
        nr = np.array([-u[1], u[0]])
        mid = (p + q_) / 2 + nr * dep / 2
        add(mid[0], mid[1], ln, dep, math.atan2(u[1], u[0]), h, m, style, 65535)


def rect(q, h, m, style, sl=1, sd=1):
    c = list(q.minimum_rotated_rectangle.exterior.coords)
    a, b = math.dist(c[0], c[1]), math.dist(c[1], c[2])
    ang = math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0])
    if b > a:
        a, b = b, a
        ang += math.pi / 2
    o = q.minimum_rotated_rectangle.centroid
    add(o.x, o.y, min(63, a * sl), b * sd, ang, h, m, style, 65535)
    return o, a, b, ang


extra = {}
for n, q in LM:
    q = max(polys(q), key=lambda v: v.area)
    if "Library" in n:
        extra["library"] = [q.centroid.x, q.centroid.y, math.sqrt(q.area / math.pi)]
    elif "Centre Block" in n:
        ring(q, 17, 24, 11, 28)
        c = list(q.minimum_rotated_rectangle.exterior.coords)
        k = max(
            range(4),
            key=lambda k: (
                (c[k][1] + c[k + 1][1]) / 2 * 0 + math.dist(c[k], c[k + 1]) * 10 + (c[k][1] + c[k + 1][1]) / 2
            ),
        )
        m = ((c[k][0] + c[k + 1][0]) / 2, (c[k][1] + c[k + 1][1]) / 2)
        a = math.atan2(c[k + 1][1] - c[k][1], c[k + 1][0] - c[k][0])
        extra["peace"] = [*m, a]
        add(m[0], m[1], 11, 11, a, 74, 18, 28, 65535)
    elif "Laurier" in n:
        ring(q, 16, 34, 14, 28)
        rect(q, 30, 10, 28, 0.4, 0.5)
    elif "Block" in n:
        ring(q, 14, 17, 9, 28)
    elif "Notre" in n:
        o, a, b, ang = rect(q, 19, 9, 28, 1, 0.8)
        for s_ in (-1, 1):
            x = o.x + math.cos(ang) * -a * 0.42 - math.sin(ang) * s_ * b * 0.3
            z = o.y + math.sin(ang) * -a * 0.42 + math.cos(ang) * s_ * b * 0.3
            add(x, z, 7, 7, ang, 34, 22, 28, 65535)
    elif "Supreme" in n:
        rect(q, 24, 12, 28)
    elif "Gallery" in n:
        ring(q, 20, 18, 0, 29)
        c = q.representative_point()
        extra["gallery"] = [c.x, c.y]
    elif "histoire" in n:
        ring(q, 24, 24, 0, 30)
    elif "War" in n:
        ring(q, 30, 14, 0, 30)
    elif "Aberdeen" in n:
        o, a, b, ang = rect(q, 11, 7, 29)
        extra["aberdeen"] = [o.x, o.y, ang, a, b]
    else:
        ring(q, 16, 20, 0, 30)
    print("   landmark", n, round(q.area))
# --- fire and ambulance stations, by driving distance on real streets
import scipy.sparse as sp
from scipy.sparse.csgraph import dijkstra

nid = {}
eg = []
for l in sl:
    c = [(round(x), round(z)) for x, z in l.coords]
    for a, b in zip(c, c[1:]):
        if a != b:
            eg.append((nid.setdefault(a, len(nid)), nid.setdefault(b, len(nid)), math.dist(a, b)))
NN = np.array(list(nid))
deg = np.zeros(len(NN), int)
for a, b, _ in eg:
    deg[a] += 1
    deg[b] += 1
nt2 = STRtree(shapely.points(NN))
dead = np.where(deg == 1)[0]
qi, qn = nt2.query(shapely.points(NN[dead]), predicate="dwithin", distance=14)
eg += [(dead[a], b, float(np.hypot(*(NN[dead[a]] - NN[b]))) + 0.1) for a, b in zip(qi, qn) if dead[a] != b]
ea = np.array(eg)
gr = sp.coo_matrix((ea[:, 2], (ea[:, 0].astype(int), ea[:, 1].astype(int))), shape=(len(NN),) * 2).tocsr()
bn = nt2.nearest(shapely.points(C))
offd = np.hypot(*(C - NN[bn]).T)
cn = np.unique(bn[rng.choice(len(C), 900, replace=False)])
reach = dijkstra(gr, directed=False, indices=cn, limit=1500)[:, bn] + offd[None]
best = np.full(len(C), np.inf)
stn = []
while len(stn) < 200:
    gain = ((reach < 1500) & (best >= 1500)[None]) @ pop
    k = gain.argmax()
    if gain[k] < pop.sum() * 0.0012:
        break
    stn.append(k)
    best = np.minimum(best, reach[k])
resp = np.where(np.isfinite(best), 60 + best / (30 / 3.6), 999)
print("stations", len(stn), "within 4 min", pop[best < 1500].sum() / pop.sum(), "median s", np.median(resp))
STN = [[round(float(v)) for v in NN[cn[k]]] for k in stn]
log("emergency")
# --- trees
tt = []


def scatter(q, sp, ty, sz):
    x0, z0, x1, z1 = q.bounds
    n = int((x1 - x0) * (z1 - z0) / sp / sp)
    if n < 1:
        return
    a = np.column_stack([rng.uniform(x0, x1, n), rng.uniform(z0, z1, n)])
    a = a[shapely.contains_xy(q, a[:, 0], a[:, 1])]
    tt.append(np.column_stack([a, np.full(len(a), ty), rng.uniform(0.75, 1.25, len(a)) * sz]))


def along(ln, off, sp, ty, sz):
    for s in (-1, 1):
        try:
            q = ln.offset_curve(off * s)
        except Exception:
            continue
        for r in getattr(q, "geoms", [q]):
            if r.length < sp:
                continue
            a = shapely.get_coordinates(shapely.line_interpolate_point(r, np.arange(sp / 2, r.length, sp)))
            tt.append(np.column_stack([a, np.full(len(a), ty), rng.uniform(0.8, 1.2, len(a)) * sz]))


for i, b in enumerate(blocks):
    if isp[i] == 2:
        scatter(b.buffer(-3), 17, 8, 1)
    elif isp[i] == 3:
        pass
    elif isp[i]:
        scatter(b, 11, 8, 1.1)
    else:
        q = b.buffer(-15.5)
        if not q.is_empty:
            scatter(q, 10, 8, 0.85)
        e = b.exterior.buffer(0) if 0 else b.buffer(3.6, join_style=2).exterior
        a = shapely.get_coordinates(
            shapely.line_interpolate_point(e, np.arange(4, e.length, 17 if dc[i] < 6000 else 22))
        )
        tt.append(np.column_stack([a, np.full(len(a), 8), rng.uniform(0.55, 0.8, len(a))]))
for q in polys(parks0.difference(wild_).intersection(limit).difference(water.buffer(5)), 2500):
    scatter(q, 15, 0, 1.1)
stream = unary_union([l.buffer(5) for l in WILD])
for q in polys(wild_.difference(stream), 200):
    scatter(q, 8.5, 0, 0.95)
    scatter(q, 17, 2, 1.15)
for q in polys(water.buffer(16).difference(water.buffer(9)).intersection(limit)):
    scatter(q, 9, 1, 0.8)
edge = limit.buffer(2600).difference(limit).difference(water.buffer(8)).intersection(FT)
wild = unary_union([gpark, belt]).intersection(edge)
for q in polys(wild, 3000):
    scatter(q, 27, 2, 1.35)
for q in polys(edge.difference(wild), 3000):
    scatter(q, 75, 2, 1.2)
t = np.concatenate(tt)
log("trees", len(t))
aer_ = unary_union(
    [
        LineString(pts(e["geometry"])).buffer(45)
        if e["tags"]["aeroway"] in ("runway", "taxiway")
        else poly(e).buffer(25)
        for e in L("aero")
        if e["tags"]["aeroway"] in ("runway", "taxiway")
        or (poly(e) is not None and e["tags"]["aeroway"] in ("apron", "terminal"))
    ]
)
shapely.prepare(aer_)
ok = ~(shapely.contains_xy(water.buffer(3), t[:, 0], t[:, 1]) | shapely.contains_xy(aer_, t[:, 0], t[:, 1]))
t = t[ok]
k = t[:, 2] != 8
tb = unary_union([l.buffer(7) for l in tl])
shapely.prepare(tb)
bad = k & shapely.contains_xy(tb, t[:, 0], t[:, 1])
t = t[~bad]
canopy = 1 - math.exp(
    -(math.pi * (4.6 * t[:, 3]) ** 2 * shapely.contains_xy(limit, t[:, 0], t[:, 1])).sum()
    / limit.difference(water).area
)
gA = (
    unary_union([parks0, farm]).intersection(limit).area
    + A[isp == 1].sum()
    + sum(b.buffer(-13).area for b, p in zip(blocks, isp) if not p)
)
land = limit.difference(water).area
ntree = int(shapely.contains_xy(limit, t[:, 0], t[:, 1]).sum())
t = t[t[:, 2] < 8]
log("kept trees", len(t), "canopy", canopy, "green share", gA / land)
m = linemerge(
    unary_union(
        [
            LineString(pts(e["geometry"]))
            for e in W
            if e["type"] == "way" and e["tags"].get("name") in ("Rideau Canal", "Canal Rideau")
        ]
    )
)
m = max(getattr(m, "geoms", [m]), key=lambda q: q.length)
print("canal", m.length, m.coords[0], m.coords[-1])
if m.coords[0][1] > m.coords[-1][1]:
    m = LineString(list(m.coords)[::-1])
shore = water.buffer(9).buffer(0)
rp = []
for d in np.arange(150, m.length, 20):
    a = m.interpolate(d)
    b = m.interpolate(d + 5)
    dx, dz = b.x - a.x, b.y - a.y
    l = math.hypot(dx, dz) or 1
    if rp or not 0:
        for o in range(18, 400, 3):
            q = Point(a.x - dz / l * o, a.y + dx / l * o)
            if not shore.contains(q):
                break
        if o < 60:
            rp.append((q.x, q.y))
rp = [p for k, p in enumerate(rp) if k == 0 or math.dist(p, rp[k - 1]) < 120]
A_ = np.array(rp)
for _ in range(3):
    A_[1:-1] = (A_[:-2] + 2 * A_[1:-1] + A_[2:]) / 4
RIDE = [round(float(v), 1) for p in A_ for v in p]
wb = unary_union(polys(water, 3e5)).buffer(140)
EDGE = []
for q in polys(limit):
    e = LineString(q.exterior.coords).difference(wb)
    for l in getattr(linemerge(e) if e.geom_type != "LineString" else e, "geoms", [e]):
        if l.length > 900:
            l = l.simplify(6)
            n = int(l.length / 25)
            a = shapely.get_coordinates(shapely.line_interpolate_point(l, np.linspace(0, l.length, n)))
            for _ in range(4):
                a[1:-1] = (a[:-2] + 2 * a[1:-1] + a[2:]) / 4
            EDGE.append([round(float(v), 1) for p in a for v in p])
EDGE.sort(key=len, reverse=True)
print("edge ring km", sum(len(e) / 2 * 25 for e in EDGE) / 1000)
# --- arcologies at Ring stations
arco = [
    k
    for k in [
        "Mont-Bleu",
        "La Vérendrye",
        "Wateridge",
        "Elmvale",
        "Baseline",
        "Hog's Back",
        "Beacon Hill",
        "South Keys",
    ]
]
clr = unary_union([LineString(np.array(e).reshape(-1, 2)).buffer(6.5) for e in [RIDE] + EDGE])
shapely.prepare(clr)
t = t[~shapely.contains_xy(clr, t[:, 0], t[:, 1])]
# --- small bridges: across every water body people live beside, at walking spacing
BR = []
tw = []
for l in tl:
    x = l.intersection(water)
    for g_ in getattr(x, "geoms", [x]):
        if g_.geom_type == "LineString" and 14 < g_.length < 1300:
            tw.append(g_)
tU = unary_union(tw) if tw else Point(1e9, 1e9)
shapely.prepare(water)


def river(nm):
    m = linemerge(
        unary_union(
            [
                LineString(pts(e["geometry"]))
                for e in W
                if e["type"] == "way"
                and e["tags"].get("waterway")
                and nm in (e["tags"].get("name") or "")
                and len(e["geometry"]) > 1
            ]
        )
    )
    return [q for q in getattr(m, "geoms", [m]) if q.length > 150]


lz = limit.buffer(260)
shapely.prepare(lz)
for nm, gap, mxw, kind in [
    ("Rideau Canal", 300, 130, 0),
    ("Rideau River", 420, 230, 1),
    ("Gatineau", 650, 420, 1),
    ("Leamy", 400, 140, 0),
    ("Ottawa River", 1000, 900, 2),
]:
    done = []
    for r_ in river(nm):
        for d in np.arange(gap * 0.4, r_.length, gap / 4):
            a = r_.interpolate(d)
            b = r_.interpolate(min(r_.length, d + 25))
            dx, dz = b.x - a.x, b.y - a.y
            h = math.hypot(dx, dz)
            if h < 1 or not lz.contains(a) or any(math.dist((a.x, a.y), q) < gap for q in done):
                continue
            e = []
            for s_ in (-1, 1):
                for o in range(4, mxw, 4):
                    x, z = a.x - dz / h * o * s_, a.y + dx / h * o * s_
                    if not shapely.contains_xy(water, x, z):
                        e.append((x - dz / h * 5 * s_, z + dx / h * 5 * s_))
                        break
            if len(e) < 2:
                continue
            L_ = LineString(e)
            if (
                L_.length > mxw
                or L_.length < 16
                or L_.distance(tU) < (110 if kind < 2 else 380)
                or not all(limit.distance(Point(*q)) < 90 for q in e)
            ):
                continue
            BR.append([*e[0], *e[1], kind if L_.length < 150 else 2])
            done.append((a.x, a.y))
    print("  bridges", nm, len(done))
nb = len(BR)
for l in WILD:  # little arched footbridges over the streams
    for d in np.arange(130, l.length - 60, 210):
        a = l.interpolate(d)
        b = l.interpolate(d + 4)
        dx, dz = b.x - a.x, b.y - a.y
        h = math.hypot(dx, dz)
        if h > 0 and a.distance(tramU) > 16 and not shapely.contains_xy(water, a.x, a.y):
            BR.append([a.x - dz / h * 8.5, a.y + dx / h * 8.5, a.x + dz / h * 8.5, a.y - dx / h * 8.5, 3])
print("bridges", nb, "footbridges", len(BR) - nb, "tram bridges", len(tw))
clb = unary_union([LineString([b[:2], b[2:4]]).buffer(5.5) for b in BR])
shapely.prepare(clb)
t = t[~shapely.contains_xy(clb, t[:, 0], t[:, 1])]
IC = np.array([shapely.maximum_inscribed_circle(b, 3).coords[0] for b in blocks])
# --- pack
OX, OZ = -15500, -11000
q16 = lambda v, o: np.clip(np.round((np.asarray(v) - o) * 2), 0, 65535).astype("<u2")
pack = lambda b: base64.b64encode(gzip.compress(b, 9)).decode()
B = np.array(B)
cell = lambda x, z: (np.floor((x - OX) / 1000) * 64 + np.floor((z - OZ) / 1000)).astype(int)


def bycell(M):
    k = cell(M[:, 0], M[:, 1])
    o = np.argsort(k, kind="stable")
    M = M[o]
    u, s, n = np.unique(k[o], return_index=True, return_counts=True)
    return M, [[int(a), int(b), int(c)] for a, b, c in zip(u, s, n)]


B, bc = bycell(B)
t, tc = bycell(t)
rec = np.zeros(
    len(B),
    dtype=[
        ("x", "<u2"),
        ("z", "<u2"),
        ("l", "u1"),
        ("d", "u1"),
        ("a", "<u2"),
        ("h", "u1"),
        ("m", "u1"),
        ("s", "u1"),
        ("r", "u1"),
        ("b", "<u2"),
    ],
)
rec["x"] = q16(B[:, 0], OX)
rec["z"] = q16(B[:, 1], OZ)
rec["l"] = np.clip(B[:, 2] * 4, 1, 255)
rec["d"] = np.clip(B[:, 3] * 4, 1, 255)
rec["a"] = (B[:, 4] / (2 * math.pi) * 65535).astype("<u2")
rec["h"] = np.clip(B[:, 5] * 2, 1, 255)
rec["m"] = B[:, 6] * 10
rec["s"] = B[:, 7]
rec["r"] = rng.integers(0, 256, len(B))
rec["b"] = B[:, 8]
tre = np.zeros(len(t), dtype=[("x", "<u2"), ("z", "<u2"), ("t", "u1"), ("s", "u1")])
tre["x"] = q16(t[:, 0], OX)
tre["z"] = q16(t[:, 1], OZ)
tre["t"] = t[:, 2]
tre["s"] = np.clip(t[:, 3] * 100, 1, 255)


def pp(q, tol):
    q = q.simplify(tol)
    return [
        [
            [round(v * 2) / 2 for p in list(r.coords)[:-1] for v in p]
            for r in [a.exterior] + [h for h in a.interiors if Polygon(h).area > 300]
        ]
        for a in polys(q, 300)
    ]


ln = lambda l: [round(v * 2) / 2 for p in l.coords for v in p]
blk = []  # all block outlines, delta packed as int16 pairs
off = [0]
for b in blocks:
    c = list(b.exterior.coords)[:-1]
    blk += [v for p in c for v in ((p[0] - OX) * 2, (p[1] - OZ) * 2)]
    off.append(off[-1] + len(c))
mlines = [(k, LN[k][2], [S[s] for s in LN[k][4]], LN[k][4]) for k in ("M1", "M2", "M3", "O")] + [
    (f"M{4 + k}", f"{n[0]} – {n[-1]}", [S[s] for s in n], n) for k, n in enumerate(XM)
]
json.dump(
    dict(
        o=[OX, OZ],
        n=[len(B), len(t), len(blocks)],
        bld=pack(rec.tobytes()),
        bc=bc,
        tree=pack(tre.tobytes()),
        tc=tc,
        blk=pack(np.array(blk).round().astype("<u2").tobytes()),
        bo=pack(np.array(off, "<u4").tobytes()),
        bp=pack(isp.astype("u1").tobytes()),
        bd=pack((DI + 1).astype("u1").tobytes()),
        bi=pack(
            np.column_stack(
                [
                    homes.round(),
                    np.clip(dp, 0, 9999),
                    np.clip(dhs, 0, 65000),
                    shapely.distance(shapely.points(C), tramU),
                    resp,
                ]
            )
            .astype("<u2")
            .tobytes()
        ),
        gt=pack(
            np.array(
                [
                    [
                        max(0, round((v - (OX if k % 2 == 0 else OZ)) * 2))
                        for k, v in enumerate(GATE.get(i, [OX, OZ, OX, OZ]))
                    ]
                    for i in range(len(blocks))
                ],
                "<u2",
            ).tobytes()
        ),
        cx=pack(np.column_stack([q16(IC[:, 0], OX), q16(IC[:, 1], OZ)]).tobytes()),
    ),
    open("site3/city.json", "w"),
    separators=(",", ":"),
)
AERO = dict(runway=[], taxi=[], apron=[], terminal=[])
for e in L("aero"):
    k = e["tags"]["aeroway"]
    if k in ("runway", "taxiway"):
        AERO["runway" if k == "runway" else "taxi"].append(
            [ln(LineString(pts(e["geometry"]))), float(e["tags"].get("width", 0) or 0)]
        )
    else:
        q = poly(e)
        if q is not None and q.area > 400:
            AERO[k] += pp(q, 2)

json.dump(
    dict(
        water=pp(water, 3),
        land=pp(FR.difference(water), 3),
        limit=pp(limit.difference(water), 6),
        wild=pp(wild_, 2),
        streams=[ln(l) for l in WILD],
        parks=pp(parks0.difference(wild_).intersection(limit).difference(water), 3),
        farm=pp(farm, 3),
        belt=pp(belt.difference(water), 12),
        gpark=pp(gpark.difference(water), 12),
        trams=[
            dict(a=a[0], b=a[1], p=ln(l))
            for a, l in zip(trams, [max(getattr(l, "geoms", [l]), key=lambda q: q.length) for l in tl])
        ],
        metro=[dict(id=k, name=n, p=[[round(x), round(z)] for x, z in p], s=s) for k, n, p, s in mlines],
        bridges=[[round(float(v), 1) for v in b] for b in BR],
        tbridges=[ln(l.simplify(3)) for l in tw],
        venues=[v[:6] for v in VEN],
        arcades=ARC,
        aero=AERO,
        districts=[[d[0], round(DP[k][0]), round(DP[k][1]), d[3], d[6]] for k, d in enumerate(DIST)],
        ride=RIDE,
        stations=STN,
        edge=EDGE,
        extra={k: [round(v, 2) for v in e] for k, e in extra.items()},
        arco=[[k, *map(round, S[k])] for k in arco],
        hubs=[[k, *map(round, S[k])] for k in hubs],
        canal=[
            ln(l)
            for l in [
                LineString(pts(e["geometry"]))
                for e in W
                if e["type"] == "way" and e["tags"].get("name") in ("Rideau Canal", "Canal Rideau")
            ]
            if l.length > 150
        ],
        stats=dict(
            pop=round(pop.sum()),
            homes=round(homes.sum()),
            land=round(land / 1e6, 1),
            trees=ntree,
            canopy=round(canopy * 100),
            green=round(gA / land * 100),
            tram=round(pop[cov].sum() / pop.sum() * 100),
            park=round(pop[dp < 300].sum() / pop.sum() * 100),
            track=round(track / 1000),
            lines=len(trams),
            newparks=int((isp == 1).sum()),
            squares=len(sq),
            stops=len(hubs),
            mlines=len(mlines),
            mkm=round(sum(LineString(p).length for _, _, p, _ in mlines) / 1000),
            venues=len(VEN),
            shopshare=round(shopshare * 100),
            courts=len(GATE),
            courtpct=round(100 * len(GATE) / max(1, int((isp == 0).sum()))),
            bridges=nb + len(tw),
            foot=len(BR) - nb,
            corr=len(WILD),
            corrkm=round(sum(l.length for l in WILD) / 1000),
            stations=len(STN),
            resp=round(pop[best < 1500].sum() / pop.sum() * 100),
            metro=round(pop[dhs < 650].sum() / pop.sum() * 100),
            edge=round(sum(len(e) / 2 * 25 for e in EDGE) / 1000),
            blocks=len(blocks),
            lots=len(B),
        ),
    ),
    open("site3/ground.json", "w"),
    ensure_ascii=False,
    separators=(",", ":"),
)
import os

print("ride m", LineString(np.array(RIDE).reshape(-1, 2)).length)
log("done", {f: os.path.getsize("site3/" + f) // 1024 for f in os.listdir("site3")})
print(json.load(open("site3/ground.json"))["stats"])
