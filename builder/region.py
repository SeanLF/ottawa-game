"""Overture for the whole region, once: one file per kind, sorted by place, so that any block reads only what lies around it."""

import pathlib
import sys
import time

import numpy as np

KEEP = pathlib.Path(__file__).resolve().parent / "cache/region"
RELEASE = "2026-12-16.0"
BOX = (-76.02, 45.22, -75.38, 45.58)
CELL = 2048
KINDS = {
    "building": "buildings",
    "building_part": "buildings",
    "segment": "transportation",
    "place": "places",
    "land_use": "base",
    "land": "base",
    "land_cover": "base",
    "water": "base",
    "infrastructure": "base",
    "address": "addresses",
}


def fetch(kind):
    f = KEEP / f"{kind}.parquet"
    if f.exists():
        return f
    import pyarrow as pa
    import pyarrow.compute as pc
    import pyarrow.dataset as ds
    import pyarrow.parquet as pq
    from overturemaps import core
    from pyproj import Transformer

    from land import MX, MY

    t = time.time()
    b = lambda k: pc.field("bbox", k)
    files = core._get_files_from_stac(KINDS[kind], kind, core.BBox(*BOX), RELEASE)
    T = (
        ds.dataset(files, filesystem=core._s3_filesystem(20, 60))
        .to_table(filter=(b("xmin") < BOX[2]) & (b("xmax") > BOX[0]) & (b("ymin") < BOX[3]) & (b("ymax") > BOX[1]))
        .replace_schema_metadata(None)
        .combine_chunks()
    )
    e = np.stack(
        [np.asarray(pc.struct_field(T["bbox"], k).to_numpy(), float) for k in ("xmin", "ymin", "xmax", "ymax")], 1
    )
    to = Transformer.from_crs(4326, 2959, always_xy=True)
    c = [to.transform(e[:, p], e[:, q]) for p, q in ((0, 1), (2, 1), (0, 3), (2, 3))]
    X = np.stack([v[0] for v in c], 1) - MX
    Y = np.stack([v[1] for v in c], 1) - MY
    side = {"x0": X.min(1), "y0": Y.min(1), "x1": X.max(1), "y1": Y.max(1)}
    for k, v in side.items():
        T = T.append_column(k, pa.array(v.astype("f4")))
    a = np.floor((side["x0"] + side["x1"]) / 2 / CELL).astype(int)
    d = np.floor((side["y0"] + side["y1"]) / 2 / CELL).astype(int)
    large = np.maximum(side["x1"] - side["x0"], side["y1"] - side["y0"]) > CELL
    T = T.take(np.lexsort((side["x0"], a, d, large))).drop_columns(
        [k for k in ("bbox", "theme", "type", "version") if k in T.schema.names]
    )
    KEEP.mkdir(parents=True, exist_ok=True)
    w = f.with_suffix(".tmp")
    pq.write_table(T, w, compression="zstd", row_group_size=2048)
    w.replace(f)
    print(f"{kind:15} {T.num_rows:7} rows {f.stat().st_size / 1e6:6.1f} MB {time.time() - t:5.1f} s", flush=True)
    return f


def sides(lon, lat):
    from pyproj import Transformer

    from land import MX, MY

    x, y = Transformer.from_crs(4326, 2959, always_xy=True).transform(lon, lat)
    return np.asarray(x) - MX, np.asarray(y) - MY


def streets():
    """Roads, paths and rails of OpenStreetMap with their node numbers, and every tagged node on them."""
    import osmium
    import pyarrow as pa
    import pyarrow.parquet as pq

    t = time.time()
    src = str(KEEP / "ottawa.osm.pbf")
    W = []
    on = set()
    for o in (
        osmium.FileProcessor(src, osmium.osm.NODE | osmium.osm.WAY)
        .with_locations()
        .with_filter(osmium.filter.KeyFilter("highway", "railway").enable_for(osmium.osm.WAY))
    ):
        if not o.is_way():
            continue
        q = [(n.ref, n.lon, n.lat) for n in o.nodes if n.location.valid()]
        if len(q) > 1:
            W.append((o.id, [k[0] for k in q], [k[1] for k in q], [k[2] for k in q], [[k.k, k.v] for k in o.tags]))
            on.update(k[0] for k in q)
    N = [
        (o.id, o.lon, o.lat, [[k.k, k.v] for k in o.tags])
        for o in osmium.FileProcessor(src, osmium.osm.NODE).with_filter(osmium.filter.EmptyTagFilter())
        if o.id in on or any(k in o.tags for k in ("highway", "railway", "public_transport", "crossing", "barrier"))
    ]
    size = np.array([len(w[1]) for w in W])
    x, y = sides(np.concatenate([w[2] for w in W]), np.concatenate([w[3] for w in W]))
    at = np.r_[0, np.cumsum(size)[:-1]]
    B = [
        f.reduceat(v, at).astype("f4") for f, v in ((np.minimum, x), (np.minimum, y), (np.maximum, x), (np.maximum, y))
    ]
    order = np.lexsort((B[0], np.floor((B[0] + B[2]) / 2 / CELL), np.floor((B[1] + B[3]) / 2 / CELL)))
    tags = pa.list_(pa.list_(pa.string()))
    T = pa.table(
        {
            "id": [w[0] for w in W],
            "nodes": [w[1] for w in W],
            "lon": [w[2] for w in W],
            "lat": [w[3] for w in W],
            "tags": pa.array([w[4] for w in W], tags),
            **dict(zip(("x0", "y0", "x1", "y1"), B)),
        }
    ).take(order)
    pq.write_table(T, KEEP / "way.parquet", compression="zstd", row_group_size=2048)
    x, y = sides([n[1] for n in N], [n[2] for n in N])
    x, y = x.astype("f4"), y.astype("f4")
    T = pa.table(
        {
            "id": [n[0] for n in N],
            "lon": [n[1] for n in N],
            "lat": [n[2] for n in N],
            "tags": pa.array([n[3] for n in N], tags),
            "x0": x,
            "y0": y,
            "x1": x,
            "y1": y,
        }
    ).take(np.lexsort((x, np.floor(x / CELL), np.floor(y / CELL))))
    pq.write_table(T, KEEP / "node.parquet", compression="zstd", row_group_size=4096)
    print(
        len(W),
        "ways",
        len(N),
        "nodes",
        [round((KEEP / f"{k}.parquet").stat().st_size / 1e6, 1) for k in ("way", "node")],
        "MB",
        round(time.time() - t, 1),
        "s",
        flush=True,
    )


LIDAR = "/vsicurl/https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-1m/{}-mosaic-1m-{}.tif"
LAND = (-26624, -24576, 26624, 20480)


def lidar(kind, step):
    """One lidar surface of the whole region on our own grid, south first, read from the coarse levels of the two files that meet in the west."""
    import rasterio
    from rasterio.enums import Resampling
    from rasterio.transform import from_origin
    from rasterio.vrt import WarpedVRT

    from land import MX, MY

    f = KEEP / f"{kind}{step}.npy"
    t = time.time()
    if f.exists():
        return np.load(f, mmap_mode="r")
    x0, y0, x1, y1 = LAND
    w, h = (x1 - x0) // step, (y1 - y0) // step
    out = np.full((h, w), np.nan, "f4")
    with rasterio.Env(
        GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
        GDAL_HTTP_USERAGENT="map-sketch/1.0",
        GDAL_HTTP_MAX_RETRY=3,
        GDAL_HTTP_RETRY_DELAY=1,
        CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif",
        GDAL_CACHEMAX=512,
    ):
        for part in ("9_2", "8_2"):
            with (
                rasterio.open(LIDAR.format(part, kind), overview_level=int(np.log2(step)) - 1) as d,
                WarpedVRT(
                    d,
                    crs="EPSG:2959",
                    transform=from_origin(x0 + MX, y1 + MY, step, step),
                    width=w,
                    height=h,
                    resampling=Resampling.bilinear,
                ) as v,
            ):
                a = np.flipud(v.read(1, masked=True).astype("f4").filled(np.nan))
            out = np.where(np.isnan(out), a, out)
            print(
                kind,
                step,
                "m",
                part,
                "covers",
                round(float(np.isfinite(a).mean()), 3),
                round(time.time() - t, 1),
                "s",
                flush=True,
            )
    w = f.with_suffix(".tmp.npy")
    np.save(w, out)
    w.replace(f)
    return out


if __name__ == "__main__":
    for k in sys.argv[1:] or KINDS:
        streets() if k == "osm" else lidar(k[:3], int(k[3:])) if k[:3] in ("dtm", "dsm") else fetch(k)
