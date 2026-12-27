import base64
import collections
import csv
import json
import math
import os
import pathlib
import pickle
import sys
import time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from multiprocessing import get_context

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from ride import AGENT, LENS, META, NET, PARLIAMENT, ROOT, RUNS, ZIP

REACH, SEEN, RAYS, KEEP = 1300, 45, 720, 12
PHOTOS, WORK, CROPS = RUNS / "photos", RUNS / "looks", RUNS / "crops"
GOOD = 0.8
LENSES = {"gopro": LENS, **{f"flat {f}": f for f in (0.5, 0.62, 0.75, 0.9)}}


def shots():
    from land import MX, MY, to

    out = []
    for part in ("database", "query"):
        with open(META / f"{part}-seq_info.csv") as f:
            seq = {r["key"]: r["sequence_key"] for r in csv.DictReader(f)}
        with open(META / f"{part}-raw.csv") as f:
            for r in csv.DictReader(f):
                if r["pano"] == "True" or not (45.40 < float(r["lat"]) < 45.445 and -75.73 < float(r["lon"]) < -75.665):
                    continue
                x, y = to.transform(float(r["lon"]), float(r["lat"]))
                far = math.dist((x - MX, y - MY), PARLIAMENT)
                if far < REACH:
                    out.append(
                        {
                            "credit": f"Mapillary {r['key']}, CC BY-SA",
                            "key": r["key"],
                            "file": f"train_val/ottawa/{part}/images/{r['key']}.jpg",
                            "x": x - MX,
                            "y": y - MY,
                            "look": math.radians(90 - float(r["ca"])),
                            "seq": seq[r["key"]] + r["captured_at"],
                            "far": far,
                            "snow": r["captured_at"][5:7] in ("12", "01", "02", "03"),
                        }
                    )
    listed = RUNS / "commons_pages.json"
    for k, p in json.loads(listed.read_text()).items() if listed.exists() else []:
        glass = str((p or {}).get("exif", {}).get("FocalLengthIn35mmFilm", ""))
        glass = float(glass) if glass.replace(".", "").isdigit() else 0
        if not p or p["heading"] is None and not 14 <= glass <= 60 or not (RUNS / "commons" / f"c{k}.jpg").exists():
            continue
        x, y = to.transform(p["lon"], p["lat"])
        far = math.dist((x - MX, y - MY), PARLIAMENT)
        if far < REACH:
            many = "Mapillary" in p["title"]
            row = {
                "credit": f"{p['artist'].strip()}, {p['license']}, Wikimedia Commons {p['title'][5:]}",
                "key": f"c{k}",
                "file": "",
                "x": x - MX,
                "y": y - MY,
                "look": None if p["heading"] is None else math.radians(90 - p["heading"]),
                "seq": p["title"][5:48] if many else f"c{k}",
                "far": far,
                "snow": not many and any(str(p["date"])[4:8] == f"-{m}-" for m in ("12", "01", "02", "03")),
                "title": p["title"][5:],
            }
            if row["look"] is None:
                row["lens"] = glass / 43.27 * math.hypot(p["w"], p["h"]) / max(p["w"], p["h"])
            out.append(row)
    return sorted(out, key=lambda r: r["far"])


def fetch(rows):
    from remotezip import RemoteZip

    PHOTOS.mkdir(parents=True, exist_ok=True)
    todo = [r for r in rows if not (PHOTOS / f"{r['key']}.jpg").exists()]
    for r in todo:
        if not r["file"]:
            os.link(RUNS / "commons" / f"{r['key']}.jpg", PHOTOS / f"{r['key']}.jpg")
    todo = [r for r in todo if r["file"]]

    def some(part):
        if part:
            with RemoteZip(ZIP, headers=AGENT) as z:
                for r in part:
                    tmp = PHOTOS / f"{r['key']}.part"
                    tmp.write_bytes(z.read(r["file"]))
                    os.replace(tmp, tmp.with_suffix(".jpg"))

    with ThreadPoolExecutor(4) as pool:
        list(pool.map(some, [todo[i::4] for i in range(4)]))


def label(keys):
    os.environ.update(HF_HOME=str(ROOT / "models"), HF_HUB_OFFLINE="1")
    import torch
    from PIL import Image
    from transformers import SegformerForSemanticSegmentation

    net = SegformerForSemanticSegmentation.from_pretrained(NET, dtype=torch.float16).to("mps").eval()
    mean, std = (torch.tensor(v, device="mps").view(1, 3, 1, 1) for v in ([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]))
    WORK.mkdir(parents=True, exist_ok=True)
    with torch.inference_mode():
        for key in keys:
            out = WORK / f"{key}.png"
            if out.exists() or not (PHOTOS / f"{key}.jpg").exists():
                continue
            x = (
                torch.from_numpy(np.asarray(Image.open(PHOTOS / f"{key}.jpg").convert("RGB")).copy())
                .permute(2, 0, 1)[None]
                .to("mps")
                .float()
                / 255
            )
            h, w = x.shape[2:]
            size = (768, round(768 * w / h / 32) * 32) if w >= h else (round(768 * h / w / 32) * 32, 768)
            y = net(
                pixel_values=torch.nn.functional.interpolate((x - mean) / std, size, mode="bicubic").half()
            ).logits.float()
            k = torch.nn.functional.interpolate(y, (h, w), mode="bilinear").argmax(1)[0].to(torch.uint8).cpu().numpy()
            tmp = WORK / f"{key}.tmp.png"
            Image.fromarray(k).save(tmp)
            os.replace(tmp, out)


def town():
    f = WORK / "walls.npz"
    if not f.exists():
        import tile

        WORK.mkdir(parents=True, exist_ok=True)
        F, own, n = [], [], math.ceil((REACH + 200) / 128)
        for i in range(-n, n + 1):
            for j in range(-n + 2, n + 4):
                t = json.loads(tile.build(i, j))
                w = np.frombuffer(base64.b64decode(t["walls"]), "<f4").reshape(-1, 8).astype(float)
                F.append(np.c_[w[:, :4], w[:, 6] + w[:, 4], w[:, 6] + w[:, 5]])
                own += [t["own"][int(k)] for k in w[:, 7]]
        np.savez(f, F=np.concatenate(F), own=np.array(own))
    with np.load(f) as z:
        return z["F"], z["own"]


def rays(w, h, lens, step):
    v, u = np.mgrid[step // 2 : h : step, step // 2 : w : step]
    side = max(w, h)
    if isinstance(lens, tuple):
        a, b = (u - w / 2) / (lens[0] * side), (v - h / 2) / (lens[1] * side)
        r = np.hypot(a, b)
        t = r.copy()
        for _ in range(12):
            t2 = t * t
            t = r / (1 + t2 * (lens[2] + t2 * (lens[3] + t2 * (lens[4] + t2 * lens[5]))))
        s = np.where(r > 1e-6, np.tan(np.minimum(t, 1.45)) / np.maximum(r, 1e-6), 1)
        a, b = a * s, b * s
    else:
        a, b = (u - w / 2) / (lens * side), (v - h / 2) / (lens * side)
    d = np.stack([np.ones_like(a), -a, -b], -1)
    return u, v, d / np.linalg.norm(d, axis=-1, keepdims=True)


def turn(d, pitch):
    c, s = math.cos(pitch), math.sin(pitch)
    x, z = c * d[..., 0] - s * d[..., 2], s * d[..., 0] + c * d[..., 2]
    return np.arctan2(d[..., 1], x), np.arcsin(z.clip(-1, 1))


class Town:
    def __init__(self):
        from land import CHUNK, PAD, heights

        self.F, self.own = town()
        self.mid = (self.F[:, :2] + self.F[:, 2:4]) / 2
        self.half = np.linalg.norm(self.F[:, 2:4] - self.F[:, :2], axis=1) / 2
        self.ground = lambda x, y: float(
            heights(math.floor(x / CHUNK), math.floor(y / CHUNK))[0][int(y % CHUNK) + PAD, int(x % CHUNK) + PAD]
        )
        self.way = np.stack([np.cos(np.arange(RAYS) * 2 * np.pi / RAYS), np.sin(np.arange(RAYS) * 2 * np.pi / RAYS)], 1)

    def around(self, x, y, z):
        pick = np.where(np.linalg.norm(self.mid - [x, y], axis=1) - self.half < 160)[0]
        F = self.F[pick]
        e, g = F[:, 2:4] - F[:, :2], F[:, :2] - [x, y]
        d = self.way[:, None]
        den = d[..., 0] * e[:, 1] - d[..., 1] * e[:, 0]
        den = np.where(np.abs(den) < 1e-9, 1e-9, den)
        t = (g[:, 0] * e[:, 1] - g[:, 1] * e[:, 0]) / den
        s = (g[:, 0] * d[..., 1] - g[:, 1] * d[..., 0]) / den
        t = np.where((t > 0.3) & (s >= 0) & (s <= 1), t, np.inf)
        n = min(40, t.shape[1])
        if n == 0:
            return None
        near = np.argpartition(t, n - 1, axis=1)[:, :n] if n < t.shape[1] else np.tile(np.arange(n), (RAYS, 1))
        near = np.take_along_axis(near, np.argsort(np.take_along_axis(t, near, 1), 1), 1)
        far = np.take_along_axis(t, near, 1)
        top = np.where(np.isfinite(far), np.arctan2(F[near, 5] - z, np.where(np.isfinite(far), far, 1)), -2)
        rise = np.maximum.accumulate(top, 1)
        slope = np.abs((e[near] * np.stack([-self.way[:, 1], self.way[:, 0]], 1)[:, None]).sum(2)) / np.maximum(
            np.linalg.norm(e[near], axis=2), 1e-6
        )
        return {
            "rise": rise,
            "far": far,
            "id": self.own[pick][near],
            "slope": slope,
            "sky": rise[:, -1],
            "floor": np.where(
                np.isfinite(far[:, 0]), np.arctan2(-1.5, np.where(np.isfinite(far[:, 0]), far[:, 0], 1)), 0.0
            ),
        }


def agree(view, az, el, kind, looks):
    k = np.round((az[None] + looks[:, None]) / (2 * np.pi / RAYS)).astype(int) % RAYS
    sky, floor = view["sky"][k], view["floor"][k]
    said = np.where(el[None] > sky, 1, np.where(el[None] < floor, 2, 0))
    hit = said == kind[None]
    house, over = kind == 0, (said == 0) & (kind[None] != 0)
    both = (hit & house).sum(1) / np.maximum(house.sum() + over.sum(1), 1)
    part = [(hit & (kind == c)).sum(1) / (kind == c).sum() for c in range(3) if (kind == c).mean() > 0.03]
    return 0.5 * both + 0.5 * np.mean(part, axis=0)


def kinds(what):
    out = np.full(what.shape, 9)
    out[(what == 2) | (what == 3)] = 0
    out[what == 10] = 1
    out[(what <= 1) | (what == 9)] = 2
    return out


def night(key):
    from PIL import Image

    sky = np.asarray(Image.open(PHOTOS / f"{key}.jpg").convert("RGB"))[
        np.asarray(Image.open(WORK / f"{key}.png")) == 10
    ]
    if len(sky) < 500:
        return False
    m = np.median(sky, 0)
    return bool(m.mean() < 82 and abs(m[2] - m[0]) < 30)


def solve(world, r, lens, quick=False):
    from PIL import Image

    what = np.asarray(Image.open(WORK / f"{r['key']}.png"))
    h, w = what.shape
    u, v, d = rays(w, h, lens, max(1, round(10 * w / 640)))
    keep = ~((v > 0.88 * h) & (u < 0.24 * w)) & (v < 0.93 * h)
    kind = kinds(what[v, u])
    keep &= kind < 9
    d, kind = d[keep], kind[keep]
    sky = (kind == 1).sum() >= 60
    if len(kind) < 300 or (kind == 0).sum() < 120 or not (sky or (kind == 2).sum() >= 200 and not quick):
        return None
    best = (-1,)
    spots = (
        [(0.0, 0.0)]
        if quick
        else [(0.0, 0.0), (3, 0), (-3, 0), (0, 3), (0, -3), (2.5, 2.5), (2.5, -2.5), (-2.5, 2.5), (-2.5, -2.5)]
    )
    first = None
    for dx, dy in spots:
        x, y = r["x"] + dx, r["y"] + dy
        z = world.ground(x, y) + 1.5
        view = world.around(x, y, z)
        if view is None:
            continue
        looks = (
            np.radians(np.arange(-28, 29, 2) if sky else np.arange(-8, 9, 2)) + r["look"]
            if first is None
            else np.radians(np.arange(-6, 6.1, 1)) + first[1]
        )
        for pitch in np.radians(np.arange(-10, 26, 3)) if first is None else first[2] + np.radians([-2, -1, 0, 1, 2]):
            az, el = turn(d, pitch)
            s = agree(view, az, el, kind, looks) - 0.004 * math.hypot(dx, dy)
            k = int(s.argmax())
            if s[k] > best[0]:
                best = (float(s[k]), float(looks[k]), float(pitch), x, y, z)
        if first is None:
            first = best
    return None if best[0] < 0 else (*best, bool(sky))


def inside(view):
    votes = 0
    for k in range(0, RAYS, RAYS // 9):
        ids = view["id"][k][np.isfinite(view["far"][k])]
        votes += bool(len(ids)) and bool((np.unique(ids, return_counts=True)[1] % 2).any())
    return votes >= 5


def scan(world, r, reach=12, best=6):
    from PIL import Image

    what = np.asarray(Image.open(WORK / f"{r['key']}.png"))
    h, w = what.shape
    u, v, d = rays(w, h, r["lens"], max(1, round(max(h, w) / 56)))
    kind = kinds(what[v, u])
    keep = kind < 9
    d, kind = d[keep], kind[keep]
    if len(kind) < 700 or (kind == 0).sum() < 500 or (kind == 1).mean() < 0.03:
        return []
    found = []

    def look_from(x, y, looks, pitches, off):
        z = world.ground(x, y) + 1.5
        view = world.around(x, y, z)
        if view is None or inside(view):
            return
        for pitch in pitches:
            az, el = turn(d, pitch)
            s = agree(view, az, el, kind, looks) - 0.002 * off
            for k in np.argsort(-s)[:4]:
                found.append((float(s[k]), float(looks[k]), float(pitch), x, y, z))

    def apart(some, wide):
        out = []
        for f in sorted(some, reverse=True):
            if all(abs((f[1] - g[1] + math.pi) % (2 * math.pi) - math.pi) > wide for g in out):
                out.append(f)
        return out

    for dx in range(-reach, reach + 1, 4):
        for dy in range(-reach, reach + 1, 4):
            if math.hypot(dx, dy) <= reach * 1.1:
                look_from(
                    r["x"] + dx,
                    r["y"] + dy,
                    np.radians(np.arange(0, 360, 3)),
                    np.radians(np.arange(-4, 29, 4)),
                    math.hypot(dx, dy),
                )
    first, found = apart(found, math.radians(12))[:best], []
    for _, look, pitch, x, y, _ in first:
        for dx in (-2, 0, 2):
            for dy in (-2, 0, 2):
                look_from(
                    x + dx,
                    y + dy,
                    look + np.radians(np.arange(-4, 5)),
                    pitch + np.radians([-2, -1, 0, 1, 2]),
                    math.dist((x + dx, y + dy), (r["x"], r["y"])),
                )
    return [(*f, True) for f in apart(found, math.radians(12))[:best]]


def straight(rgb):
    c = rgb.astype(np.float32) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def read(world, r, lens, pose):
    from PIL import Image
    from scipy.ndimage import binary_erosion

    score, look, pitch, x, y, z, sky = pose
    if night(r["key"]):
        return []
    what = np.asarray(Image.open(WORK / f"{r['key']}.png"))
    pic = straight(np.asarray(Image.open(PHOTOS / f"{r['key']}.jpg").convert("RGB")))
    h, w = what.shape
    u, v, d = rays(w, h, lens, max(1, round(3 * w / 640)))
    az, el = turn(d, pitch)
    k = np.round((az + look) / (2 * np.pi / RAYS)).astype(int) % RAYS
    view = world.around(x, y, z)
    step = (view["rise"][k] < el[..., None]).sum(-1)
    hit = step < view["rise"].shape[1]
    step = np.minimum(step, view["rise"].shape[1] - 1)
    own, far, slope = (np.where(hit & (el > view["floor"][k]), view[n][k, step], 0) for n in ("id", "far", "slope"))
    kind = what[v, u]
    colour = pic[v, u]
    road = colour[(kind == 0) & (v < 0.85 * h)]
    road = road[(road.max(1) < 0.9)] if len(road) else road
    if len(road) > 60:
        road, sure_light = np.median(road, 0), 1.0
        scene = float(np.median(colour[kind != 10].mean(-1)))
        base = (road / road.mean()).clip(0.75, 1.3) ** 0.6 * math.sqrt(road.mean() * scene)
    else:
        base, sure_light = np.full(3, float(np.median(colour[kind != 10].mean(-1))) if (kind != 10).any() else 0.2), 0.5
    sure_light *= 1.0 if sky else 0.6
    if base.min() < 0.004:
        return []
    out = []
    solid = (kind == 2) | (kind == 3)
    logo = (v > 0.88 * h) & (u < 0.24 * w)
    for o in np.unique(own[(own != 0) & solid]):
        area = (own == o) & (far < SEEN) & (slope > 0.3)
        inner = binary_erosion(area, iterations=2)
        good = inner & solid & ~logo
        n = int(good.sum())
        if n < 150 or n < 0.35 * inner.sum():
            continue
        c = colour[good]
        c = c[(c.max(1) < 0.97)] / base
        if len(c) < 100:
            continue
        rows, cols = np.where(area & solid)
        box = [
            int(u[0, cols.min()]) - 2,
            int(v[rows.min(), 0]) - 2,
            int(u[0, cols.max()]) + 3,
            int(v[rows.max(), 0]) + 3,
        ]
        open_share = n / max(1, int(inner.sum()))
        edge = float(np.mean([box[0] <= 4, box[2] >= w - 4, box[1] <= 4]))
        out.append(
            {
                "own": int(o),
                "n": n,
                "far": float(far[good].mean()),
                "slope": float(slope[good].mean()),
                "c": c[np.linspace(0, len(c) - 1, min(len(c), 1500)).astype(int)],
                "light": sure_light,
                "score": score,
                "base": base,
                "house": np.median(colour[solid], 0),
                "seq": r["seq"],
                "snow": r["snow"],
                "key": r["key"],
                "box": box,
                "worth": n
                * min(1, (box[3] - box[1]) / (0.6 * (box[2] - box[0])))
                * open_share**2
                * float(slope[good].mean())
                * (1 - 0.35 * edge),
            }
        )
    return out


def groups(c):
    from scipy.cluster.vq import kmeans2

    lum = c.mean(1)
    f = np.c_[
        np.log(lum.clip(1e-3)) * 0.8,
        1.6 * np.log((c[:, 0] / c[:, 1].clip(1e-4)).clip(0.2, 5)),
        1.6 * np.log((c[:, 2] / c[:, 1].clip(1e-4)).clip(0.2, 5)),
    ]
    mid, tag = kmeans2(f, 4, seed=1, minit="++")
    out = []
    for k in range(4):
        if (tag == k).sum() > 20:
            out.append((float((tag == k).mean()), np.median(c[tag == k], 0)))
    return out


def judge(one):
    parts = groups(one["c"])
    light = float(np.quantile(one["c"].mean(1), 0.65))
    glassy = lambda m: m.mean() < 0.36 * light or (m[2] > 1.15 * m[0] and m.mean() < 0.8 * light)
    solid = [(s, m) for s, m in parts if not glassy(m)] or parts
    warm = [(s, m) for s, m in solid if m[2] < 1.06 * m[0]]
    solid = warm if sum(s for s, _ in warm) > 0.2 else solid
    glass = sum(s for s, m in parts if glassy(m)) if len(solid) < len(parts) else 0.0
    solid.sort(key=lambda e: -e[0])
    wall = solid[0][1]
    rest = sorted(solid[1:], key=lambda e: -abs(np.log(e[1].mean() / wall.mean())) * e[0] ** 0.5)
    return wall, (rest[0][1] if rest else wall), glass


def middle(v, w):
    v, w = np.asarray(v, float), np.asarray(w, float)
    out = []
    for c in v.reshape(len(v), -1).T:
        k = np.argsort(c)
        out.append(c[k][np.searchsorted(np.cumsum(w[k]), w.sum() / 2)])
    return np.array(out)


def lab(c):
    x = (
        np.clip(c, 1e-4, 2)
        @ np.array([[0.4124, 0.2126, 0.0193], [0.3576, 0.7152, 0.1192], [0.1805, 0.0722, 0.9505]])
        / np.array([0.9505, 1, 1.089])
    )
    f = np.cbrt(x)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def told(ones):
    seen = []
    for o in ones:
        raw = o["c"] * o["base"]
        wall, trim, glass = judge(o | {"c": raw / (o["house"] / o["house"].mean()) ** 0.6})
        seen.append(
            (
                wall / wall.mean(),
                trim / trim.mean(),
                trim.mean() / wall.mean(),
                glass,
                float(np.median(o["c"], 0).mean()),
            )
        )
    w = np.array([min(o["n"], 4000) ** 0.5 * o["light"] * o["slope"] for o in ones])
    return [middle([s[k] if k < 2 else [s[k]] for s in seen], w) for k in range(5)]


def write(found):
    from PIL import Image

    by = collections.defaultdict(list)
    for one in found:
        if not one["snow"]:
            by[one["own"]].append(one)
    ready = {}
    hue = lambda c: lab(c / c.mean() * 0.3)[1:]
    for own, ones in by.items():
        close = [o for o in ones if o["slope"] > 0.6 and o["far"] < 30 and o["n"] > 600 and o["score"] > 0.86]
        runs = collections.defaultdict(list)
        for o in sorted(close or ones, key=lambda e: -e["worth"]):
            if len(runs[o["seq"]]) < 8:
                runs[o["seq"]].append(o)
        each = [told(v) for v in runs.values()]
        wall, trim, step, glass, light = (np.median([e[k] for e in each], 0) for k in range(5))
        many = len({o["key"] for v in runs.values() for o in v})
        if len(each) > 1:
            apart = [np.linalg.norm(hue(a[0]) - hue(b[0])) for i, a in enumerate(each) for b in each[:i]]
            sure = 0.95 * math.exp(-float(np.median(apart)) / 9)
        else:
            sure = 0.4 * (1 - 0.6**many)
        sure *= 1 if close else 0.5
        wall, trim, glass = wall / wall.mean() * light, trim / trim.mean() * light * step.clip(0.5, 2), float(glass[0])
        ready[own] = {
            "wall": wall,
            "trim": trim,
            "glass": glass,
            "photos": many,
            "runs": len(each),
            "sure": round(float(sure), 2),
        }
    if not ready:
        return 0, 0
    sound = [r["wall"].mean() for r in ready.values() if r["sure"] >= 0.5] or [r["wall"].mean() for r in ready.values()]
    scale = 0.30 / float(np.median(sound))
    light = {own: r["wall"].mean() for own, r in ready.items()}
    for own, r in ready.items():
        for part in ("wall", "trim"):
            r[part] = [
                round(float(v), 3) for v in (r[part] * scale * (light[own] * scale / 0.30) ** -0.6).clip(0.02, 0.8)
            ]
        r["glass"] = round(r["glass"], 2)
    tmp = WORK / "looks.tmp"
    tmp.write_text(json.dumps({str(k): v for k, v in sorted(ready.items(), key=lambda e: -e[1]["sure"])}))
    os.replace(tmp, HERE / "cache/looks.json")
    CROPS.mkdir(exist_ok=True)
    for own, ones in by.items():
        best = max(ones, key=lambda e: e["worth"])
        im = Image.open(PHOTOS / f"{best['key']}.jpg").convert("RGB")
        x0, y0, x1, y1 = best["box"]
        im = im.crop((max(0, x0), max(0, y0), min(im.width, x1), min(im.height, y1)))
        im.thumbnail((512, 512))
        im.save(CROPS / f"{own}.jpg", quality=90)
    return len(ready), sum(r["sure"] >= 0.5 for r in ready.values())


def work(rows):
    world, out = Town(), []
    choice = {}
    for r in rows:
        if not (WORK / f"{r['key']}.png").exists():
            continue
        try:
            if r["look"] is None:
                tries = scan(world, r)
                clear = tries and tries[0][0] >= GOOD and (len(tries) < 2 or tries[0][0] - tries[1][0] > 0.05)
                out.append((r["key"], r["seq"], r["lens"], tries, read(world, r, r["lens"], tries[0]) if clear else []))
                continue
            if r["seq"] not in choice:
                same = [s for s in rows if s["seq"] == r["seq"] and (WORK / f"{s['key']}.png").exists()]
                same = [same[k] for k in np.linspace(0, len(same) - 1, min(7, len(same))).astype(int)]
                marks = {n: [(solve(world, s, lens, True) or (0,))[0] for s in same] for n, lens in LENSES.items()}
                choice[r["seq"]] = max(marks, key=lambda n: np.mean(marks[n]))
            lens = LENSES[choice[r["seq"]]]
            pose = solve(world, r, lens)
            out.append(
                (
                    r["key"],
                    r["seq"],
                    choice[r["seq"]],
                    pose,
                    read(world, r, lens, pose) if pose and pose[0] >= GOOD else [],
                )
            )
        except Exception as e:
            out.append((r["key"], r["seq"], "failed " + repr(e)[:100], None, []))
    return out


def alone(n):
    return ProcessPoolExecutor(n, mp_context=get_context("spawn"))


if __name__ == "__main__":
    rows, t = shots(), time.time()
    tag = sys.argv[1] if len(sys.argv) > 1 else ""
    rows = [r for r in rows if (not r["file"]) == (tag == "commons")]
    town()
    found, log, size = [], [], 400
    with alone(1) as gpu, alone(2) as cpu:
        for a in range(0, len(rows), size):
            some = rows[a : a + size]
            fetch(some)
            gpu.submit(label, [r["key"] for r in some]).result()
            by = collections.defaultdict(list)
            for r in some:
                by[r["seq"]].append(r)
            halves = [[], []]
            for g in sorted(by.values(), key=len, reverse=True):
                min(halves, key=len).extend(g)
            for out in cpu.map(work, halves):
                for key, seq, lens, pose, seen in out:
                    log.append(
                        {"key": key, "seq": seq, "lens": lens, "pose": pose}
                        if not isinstance(pose, list)
                        else {"key": key, "seq": seq, "lens": lens, "pose": pose[0] if pose else None, "tries": pose}
                    )
                    found += seen
            (WORK / f"poses{tag}.json").write_text(json.dumps(log))
            (WORK / f"found{tag}.pkl").write_bytes(pickle.dumps(found))
            other = WORK / ("found.pkl" if tag else "foundcommons.pkl")
            n, sure = write(found + (pickle.loads(other.read_bytes()) if other.exists() else []))
            scores = [p["pose"][0] for p in log if p["pose"]]
            print(
                f"{a + len(some)} of {len(rows)} photos, {len(scores)} solved, {sum(s >= GOOD for s in scores)} good, {n} buildings, {sure} sure, {time.time() - t:.0f} s",
                flush=True,
            )
