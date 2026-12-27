import functools, hashlib, io, json, math, os, time, urllib.parse, urllib.request, pathlib, numpy as np, cv2, shapely
from functools import cache
from PIL import Image
from pyproj import Transformer
from scipy.ndimage import distance_transform_edt, gaussian_filter, median_filter, maximum_filter, map_coordinates
from home import DATA, HERE, ROOT

MX, MY = np.load(ROOT / "lidar/block.npz")["mid"]
CELL, CHUNK, PAD = 128, 512, 24
to = Transformer.from_crs(4326, 2959, always_xy=True)
back = Transformer.from_crs(2959, 4326, always_xy=True)
LAT, LON = 45.4248, -75.6990
KX, KZ = math.cos(math.radians(45.42)) * 111320, 111132
AG = {"User-Agent": "map-sketch/1.0"}


def get(url, tries=3):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AG), timeout=40) as r:
                return r.read()
        except Exception:
            if k == tries - 1:
                raise
            time.sleep(1 + k)


OPEN = "https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-1m/9_2-mosaic-1m-"


def cut(kind, west, south, n):
    import rasterio
    from rasterio.vrt import WarpedVRT
    from rasterio.transform import from_origin
    from rasterio.enums import Resampling

    with (
        rasterio.Env(
            GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
            GDAL_HTTP_USERAGENT="map-sketch/1.0",
            GDAL_HTTP_MAX_RETRY=3,
            GDAL_HTTP_RETRY_DELAY=1,
        ),
        rasterio.open(OPEN + kind + ".tif") as d,
        WarpedVRT(
            d,
            crs="EPSG:2959",
            transform=from_origin(west, south + n, 1, 1),
            width=n,
            height=n,
            resampling=Resampling.bilinear,
        ) as v,
    ):
        a = v.read(1, masked=True)
    return np.flipud(a.astype("f4").filled(np.nan))


KEEP = {}


def heights(a, b):
    f = HERE / f"cache/h_{a}_{b}.npz"
    if (a, b) in KEEP:
        return KEEP[a, b]
    if f.exists():
        with np.load(f) as z:
            out = z["g"], z["s"]
        KEEP[a, b] = out
        if len(KEEP) > 14:
            KEEP.pop(next(iter(KEEP)))
        return out
    n = CHUNK + 2 * PAD
    out = []
    for kind in ("dtm", "dsm"):
        z = cut(kind, MX + a * CHUNK - PAD, MY + b * CHUNK - PAD, n)
        bad = ~np.isfinite(z)
        if bad.all():
            z = np.full_like(z, 55.0)
        elif bad.any():
            z = z[tuple(distance_transform_edt(bad, return_indices=True)[1])]
        out.append(z)
    k = HERE / f"cache/tmp_{os.getpid()}_{a}_{b}.npz"
    np.savez_compressed(k, g=out[0], s=out[1])
    os.replace(k, f)
    return out


def rings(g):
    return [
        [list(map(tuple, r)) for r in q]
        for q in (
            [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"] if g["type"] == "MultiPolygon" else []
        )
    ]


def local(r):
    x, y = to.transform([p[0] for p in r], [p[1] for p in r])
    return np.round(np.c_[x, y] - [MX, MY], 2).tolist()


def number(e):
    d = ((e["properties"].get("sources") or [{}])[0].get("record_id") or "").split("@")[0]
    return (
        int(d[1:])
        if d[:1] in "wr" and d[1:].isdigit()
        else -int.from_bytes(hashlib.blake2b(e["id"].encode(), digest_size=6).digest(), "big")
    )


@cache
def world():
    f = HERE / "cache/world4.json"
    if not f.exists():

        def ov(n):
            return json.loads((HERE / f"cache/ov_{n}.geojson").read_text())["features"]

        B = []
        for e in ov("building"):
            p = e["properties"]
            if p.get("is_underground"):
                continue
            t = {
                "name": (p.get("names") or {}).get("primary"),
                "building:levels": p.get("num_floors"),
                "height": p.get("height"),
                "colour": p.get("facade_color"),
                "material": p.get("facade_material"),
                "class": p.get("class") or p.get("subtype"),
            }
            t = {k: v for k, v in t.items() if v is not None}
            for r in rings(e["geometry"]):
                B.append([number(e), [local(c) for c in r], t])

        def el(n):
            return json.loads((DATA / f"{n}.json").read_text())["elements"]

        R = [
            [
                local([(p["lon"], p["lat"]) for p in e["geometry"] if p]),
                {
                    k: v
                    for k, v in e["tags"].items()
                    if k in ("highway", "bridge", "name", "lanes", "layer", "bicycle", "oneway")
                    or k.startswith("cycleway")
                },
            ]
            for n in ("roads", "paths", "local")
            for e in el(n)
            if e["type"] == "way" and "highway" in e.get("tags", {}) and len(e.get("geometry", [])) > 1
        ]
        W = [
            [local(c) for c in r]
            for e in ov("water")
            if e["properties"].get("subtype") in ("river", "canal", "lake", "pond", "water", "reservoir", "stream")
            for r in rings(e["geometry"])
        ]
        k = HERE / f"cache/tmp_world_{os.getpid()}"
        json.dump([B, R, W], open(k, "w"))
        os.replace(k, f)
    OWN = {int(o) for m in json.loads((HERE / "page/models/index.json").read_text()) for o in m["own"]}

    def flat(t):
        try:
            return float(str(t.get("height", "")).replace("m", "")) < 2.2
        except ValueError:
            return False

    B, R, W = json.load(open(f))
    P = []
    many = lambda g: [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and not q.is_empty]
    for i, c, t in B:
        for q in many(shapely.affinity.translate(shapely.Polygon(c[0], c[1:]).buffer(0), -0.5, 0).simplify(0.25)):
            if q.area > 12 and (i in OWN or not flat(t)):
                P.append((i, q, t))
    L = list({l.wkb: (l, t) for c, t in R for l in [shapely.LineString(c)]}.values())
    W = [q for c in W for q in many(shapely.Polygon(c[0], c[1:]).buffer(0))]
    return P, shapely.STRtree([p for _, p, _ in P]), L, shapely.STRtree([l for l, _ in L]), W, shapely.STRtree(W)


@functools.lru_cache(1)
def lawns():
    keep = {
        "grass",
        "park",
        "garden",
        "pitch",
        "playground",
        "cemetery",
        "recreation_ground",
        "flowerbed",
        "dog_park",
        "allotments",
        "nature_reserve",
        "golf_course",
        "wood",
        "forest",
        "scrub",
        "grassland",
        "wetland",
        "farmland",
    }
    out = []
    for n in ("land_use", "land"):
        for e in json.loads((HERE / f"cache/ov_{n}.geojson").read_text())["features"]:
            if e["properties"].get("class") in keep and e["geometry"]["type"] in ("Polygon", "MultiPolygon"):
                for r in rings(e["geometry"]):
                    c = [local(q) for q in r]
                    g = shapely.Polygon(c[0], c[1:]).buffer(0)
                    out += [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area > 3]
    return out, shapely.STRtree(out)


KIND = {
    k: n
    for n, g in {
        1: "acer",
        2: "quercus juglans carya fagus aesculus",
        3: "tilia fraxinus carpinus ostrya gymnocladus catalpa",
        4: "gleditsia robinia sorbus",
        5: "ulmus celtis zelkova",
        6: "betula populus",
        7: "picea abies pinus thuja larix tsuga",
        8: "salix",
        9: "syringa malus prunus crataegus amelanchier pyrus",
    }.items()
    for k in g.split()
}


@functools.lru_cache(1)
def species():
    from scipy.spatial import cKDTree

    f = HERE / "cache/species2.npz"
    if not f.exists():
        at, kind, girth = [], [], []
        for e in json.loads((HERE / "cache/ov_land.geojson").read_text())["features"]:
            q = e["properties"]
            if q.get("class") != "tree":
                continue
            t = q.get("source_tags") or {}
            t = dict(t) if isinstance(t, (dict, list)) else {}
            g = (t.get("genus") or t.get("species") or "").split(" ")[0].lower()
            k = KIND.get(g, 7 if t.get("leaf_type") == "needleleaved" else 0)
            at.append(e["geometry"]["coordinates"])
            kind.append(k)
            try:
                girth.append(min(4.0, max(0.12, float(t.get("circumference")))))
            except (TypeError, ValueError):
                girth.append(0.55)
        w = HERE / f"cache/tmp_species_{os.getpid()}.npz"
        np.savez(w, at=np.array(local(at)), kind=np.array(kind), girth=np.array(girth))
        os.replace(w, f)
    z = np.load(f)
    return cKDTree(z["at"]), z["kind"], z["girth"]


if __name__ == "__main__":
    t = time.time()
    P, T, L, Lt, W, Wt = world()
    print("map ready", round(time.time() - t, 1), "s", len(P), "buildings", len(L), "ways", len(W), "waters")
    box = shapely.box(-140, -140, 140, 140)
    print("in our block", len(T.query(box, predicate="intersects")))
    X = np.array([p.centroid.coords[0] for _, p, _ in P])
    print("reach", X.min(0).round(), X.max(0).round())
    t = time.time()
    g, s = heights(0, 0)
    print(
        "heights",
        round(time.time() - t, 1),
        "s ground",
        g.min().round(1),
        g.max().round(1),
        "tallest",
        (s - g).max().round(1),
    )
    z = np.load(HERE.parent / "fast/summer/shape.npz")
    own = z["ground"][280:, 280:][::2, ::2][:128, :128]
    print(
        "ground against own lidar, middle miss",
        round(float(np.median(np.abs(own - g[PAD : PAD + 128, PAD : PAD + 128]))), 2),
        "m, offset",
        round(float(np.median(own - g[PAD : PAD + 128, PAD : PAD + 128])), 2),
    )
    t = time.time()
    d = get(
        f"https://maps.ottawa.ca/arcgis/rest/services/Basemap_Imagery_2022/MapServer/export?bbox={MX},{MY},{MX + 128},{MY + 128}&bboxSR=2959&imageSR=2959&size=1024,1024&format=jpg&f=image"
    )
    open(HERE / "cache/t.jpg", "wb").write(d)
    print("air photo", round(time.time() - t, 1), "s", len(d))
