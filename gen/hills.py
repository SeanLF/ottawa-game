import re, numpy as np

s = open("city.py").read()
s = s[: s.index("farm=unary_union(")]
exec(s)
z = np.load("dem/dem.npz")
M = z["M"]
n = 2**11
X0, Z0, ST, NX, NZ = -47000, -31000, 140, 326, 212
xs = X0 + np.arange(NX) * ST
zs = Z0 + np.arange(NZ) * ST
XX, ZZ = np.meshgrid(xs, zs)
lo = LO0 + XX / MX
la = LA0 - ZZ / MY
px = ((lo + 180) / 360 * n - z["x0"]) * 256
py = ((1 - np.arcsinh(np.tan(np.radians(la))) / math.pi) / 2 * n - z["y0"]) * 256
px = np.clip(px, 0, M.shape[1] - 2)
py = np.clip(py, 0, M.shape[0] - 2)
i = px.astype(int)
j = py.astype(int)
u = px - i
v = py - j
E_ = (M[j, i] * (1 - u) + M[j, i + 1] * u) * (1 - v) + (M[j + 1, i] * (1 - u) + M[j + 1, i + 1] * u) * v
src = open("city.py").read()
a = src.index("on=Polygon(")
b = src.index("print('ON bounds'")
farm = Polygon()
exec(src[a:b])
gp = poly([e for e in L("park") if e["id"] == 39285217][0])
ext = box(X0, Z0, X0 + (NX - 1) * ST, Z0 + (NZ - 1) * ST)
print("park km2 real", gp.area / 1e6, "shown before", gpark.area / 1e6)
seen = {}
for e in L("lakes") + L("water"):
    if e.get("tags", {}).get("natural") != "water" or e["id"] in seen:
        continue
    q = poly(e)
    if q is None or q.area < 25000:
        continue
    q = q.buffer(0).intersection(ext)
    if q.is_empty:
        continue
    seen[e["id"]] = (e["tags"].get("name", ""), q, e["tags"].get("water", ""))
isr = lambda n, w: bool(re.search("Chats|Desch|Rivi|River|Outaouais|Ruisseau", n)) or w in ("river", "stream")
rivers = unary_union([q for n_, q, w in seen.values() if isr(n_, w)])
lakes = [(n_, q) for n_, q, w in seen.values() if not isr(n_, w)]
H = (E_ - 62) * 1.35
D = shapely.distance(shapely.points(XX, ZZ), limit)
f = np.clip((D - 500) / 3000, 0, 1)
f = f * f * (3 - 2 * f)
H = np.maximum(H, 0) * f
Q = shapely.points(XX, ZZ)
out = []
for n_, q in lakes:
    m = shapely.dwithin(Q, q, 120)
    h = float(np.percentile(H[m], 15)) if m.any() else 0.0
    if m.any():
        H[m] = h
R_ = shapely.dwithin(Q, rivers, 90)
H[R_] = 0


def hq(x, z):
    a = (x - X0) / ST
    b = (z - Z0) / ST
    i = int(a)
    j = int(b)
    u = a - i
    v = b - j
    return (H[j, i] * (1 - u) + H[j, i + 1] * u) * (1 - v) + (H[j + 1, i] * (1 - u) + H[j + 1, i + 1] * u) * v


allw = unary_union([q for _, q in lakes] + [rivers])
shapely.prepare(allw)
cot = []
show = []
for n_, q in lakes:
    if (
        q.area < 9e4
        or not n_
        or gp.contains(q.centroid)
        or gp.intersection(q).area > 0.3 * q.area
        or limit.distance(q) < 2500
    ):
        continue
    for g in polys(q):
        ring = g.exterior
        d = 60.0
        k = 0
        while d < ring.length:
            p = ring.interpolate(d)
            t = ring.interpolate(min(ring.length, d + 4))
            dx, dz = t.x - p.x, t.y - p.y
            h = math.hypot(dx, dz) or 1
            d += rng.uniform(95, 210)
            for s_ in (1, -1):
                x, zz = p.x - dz / h * 26 * s_, p.y + dx / h * 26 * s_
                if ext.buffer(-300).contains(Point(x, zz)) and not shapely.contains_xy(allw, x, zz):
                    cot.append([round(x), round(zz), round(math.atan2(p.x - x, p.y - zz), 2)])
                    k += 1
                    break
        if k > 8:
            show.append((k, n_, g.centroid.x, g.centroid.y, g.area / 1e6))
show.sort(reverse=True)
print(len(cot), "cottages", [(a, b, round(c), round(d), round(e, 2)) for a, b, c, d, e in show[:14]])
names = {n_: q for n_, q in lakes}
park_l = [(n_, q.centroid, q.area) for n_, q in lakes if gp.contains(q.centroid) and n_ and q.area > 2e5]
print("park lakes", [(a, round(c / 1e6, 2)) for a, _, c in park_l])
# forest you can stand in: round the park lakes and the busiest cottage lakes
focus = [names[a] for a, _, _ in park_l] + [names[b] for _, b, x, zz, _ in show if x > -36000][:4]
zone = unary_union([q.buffer(620) for q in focus]).difference(allw.buffer(9)).intersection(ext.buffer(-300))
T = []
cp_ = unary_union([Point(c[0], c[1]).buffer(11) for c in cot])
shapely.prepare(cp_)
for q in polys(zone):
    x0, z0, x1, z1 = q.bounds
    m = int((x1 - x0) * (z1 - z0) / 17**2)
    a = np.column_stack([rng.uniform(x0, x1, m), rng.uniform(z0, z1, m)])
    T.append(a[shapely.contains_xy(q, a[:, 0], a[:, 1]) & ~shapely.contains_xy(cp_, a[:, 0], a[:, 1])])
T = np.vstack(T)
print("forest", len(T))
c = [e for e in show if e[2] > -36000][0]
pk = max(park_l, key=lambda t: t[2])
pack = lambda b: base64.b64encode(gzip.compress(b, 9)).decode()
ln = lambda q, tol: [
    [round(float(v)) for v in np.asarray(r.coords).ravel()] for g in polys(q.simplify(tol), 2e4) for r in [g.exterior]
]
json.dump(
    dict(
        o=[X0, Z0, ST, NX, NZ],
        h=pack((np.clip(H, 0, 6500) * 10).round().astype("<u2").tobytes()),
        lakes=[r for _, q in lakes for r in ln(q, 8)],
        rivers=ln(rivers.difference(FR.buffer(-200)), 12),
        park=ln(gp, 25),
        cot=cot,
        trees=pack(np.column_stack([T[:, 0] - X0, T[:, 1] - Z0]).round().astype("<u2").tobytes()),
        lab=[[a, round(p.x), round(p.y), 0] for a, p, _ in park_l]
        + [[b, round(x), round(zz), 1] for _, b, x, zz, _ in show[:7]],
        spot=dict(
            cottage=[round(c[2]), round(c[3])], lake=[round(pk[1].x), round(pk[1].y)], lakeName=pk[0], cotName=c[1]
        ),
        area=round(gp.area / 1e6),
    ),
    open("site3/hills.json", "w"),
    separators=(",", ":"),
    ensure_ascii=False,
)
import os

print("h max", H.max(), "KB", os.path.getsize("site3/hills.json") // 1024, "t", time.time() - T0)
