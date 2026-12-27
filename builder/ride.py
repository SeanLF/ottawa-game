import base64
import csv
import fcntl
import io
import json
import math
import os
import pathlib
import sys
import time
import traceback
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from multiprocessing import get_context

import numpy as np

from home import HERE, ROOT

RUNS, RIDES, META = ROOT / "runs", HERE / "rides", ROOT / "meta"
FIRST = "sQHwy6-3hHhokMXLSBdBnQ"
ZIP = "https://huggingface.co/datasets/deansmile123/msls/resolve/main/images_vol_2.zip"
AGENT = {"User-Agent": "map-sketch/1.0"}
NET = "nvidia/segformer-b5-finetuned-cityscapes-1024-1024"
ROAD, SIDEWALK, BUILDING, WALL, POLE, PLANT, SKY, PERSON = 0, 1, 2, 3, 5, 8, 10, 11
PARLIAMENT = (0, 300)
PART, OVERLAP = 180, 20
RULE = {"placed": 0.70, "length": 0.10, "ground": 0.30, "wall": 1.0, "painted": 0.15}
TALL = 23
LENS = (0.459, 0.450, 0.015, 0.02, -0.012, 0.002)

LIST = [
    ("gbyi72lo0i5vz5a2upp9r6", 674, 699),
    ("x8puo6h4l8z4hk35v876j5", 37, 50),
    ("x8puo6h4l8z4hk35v876j5", 73, 83),
    ("lmgPLxOJb7sTDv8JAOqGZA", 36, 47),
    ("SCSzwbRfTUUn4oDRLwmF0g", 0, 10),
    ("wne465ma9irobxhskc9hcv", 610, 623),
    ("PFkUMQH0ylVaD7MFIw5Qqg", 413, 450),
    ("qtLplgD4t90FnSk6Fap1aA", 142, 149),
    ("kMSpka2CzotaDJD4a77qqw", 373, 383),
    ("l1VFN_xfhq6CgtOrFy79jg", 771, 810),
    ("im5RvsZ2aRzGyFneaDUj1w", 155, 196),
    ("kqw1xjyyM912zaca-pl12w", 0, 14),
    ("At5VGvZGQ_FLG65kZnKG8w", 1996, 2018),
    ("0k_HaRGQSjfnVlCW_yYMqg", 67, 98),
    ("R6YxWZLyIFaHJer5OIlqMA", 41, 62),
    ("pr1z9eob7ak8or1jv1sds3", 86, 116),
    ("gbyi72lo0i5vz5a2upp9r6", 169, 206),
    ("gbyi72lo0i5vz5a2upp9r6", 23, 53),
    ("oZ7XwbDc8hePxng2Ch69ZQ", 144, 179),
    ("oZ7XwbDc8hePxng2Ch69ZQ", 0, 32),
    ("kMSpka2CzotaDJD4a77qqw", 90, 126),
    ("P-QBer9Nb9hSoI7ACQo9HA", 109, 210),
    ("pt23qyblgGsvA3-XKiz-GQ", 16, 89),
    ("50dcno9eb184ag7fbej4pn", 60, 208),
    ("IJLdtw4_GOw5Zl_WauVijg", 251, 405),
    ("6soxztpsc2ndzehyghvsvx", 775, 929),
    ("20GnnQaw7R2pR0a_ecPDnA", 0, 141),
    ("wne465ma9irobxhskc9hcv", 76, 130),
]


def frames(seq):
    from land import MX, MY, to

    out = []
    for part in ("database", "query"):
        with open(META / f"{part}-seq_info.csv") as f:
            number = {r["key"]: int(r["frame_number"]) for r in csv.DictReader(f) if r["sequence_key"] == seq}
        with open(META / f"{part}-raw.csv") as f:
            for r in csv.DictReader(f):
                if r["key"] in number:
                    x, y = to.transform(float(r["lon"]), float(r["lat"]))
                    out.append(
                        {
                            "frame": number[r["key"]],
                            "file": f"train_val/ottawa/{part}/images/{r['key']}.jpg",
                            "x": x - MX,
                            "y": y - MY,
                        }
                    )
    return sorted(out, key=lambda r: r["frame"])


def path_length(p):
    return float(np.linalg.norm(np.diff(np.asarray(p)[:, :2], axis=0), axis=1).sum())


def parts(rows):
    at = np.r_[0, np.cumsum(np.linalg.norm(np.diff([(r["x"], r["y"]) for r in rows], axis=0), axis=1))]
    if at[-1] <= 200:
        return [rows]
    n = math.ceil((at[-1] - OVERLAP) / PART)
    step = (at[-1] - OVERLAP) / n
    return [[r for r, s in zip(rows, at) if k * step - 0.01 <= s <= (k + 1) * step + OVERLAP + 0.01] for k in range(n)]


def fetch(d, rows):
    from remotezip import RemoteZip

    (d / "images").mkdir(parents=True, exist_ok=True)
    todo = [r for r in rows if not (d / "images" / f"{r['frame']:05d}.jpg").exists()]

    def some(part):
        if part:
            with RemoteZip(ZIP, headers=AGENT) as z:
                for r in part:
                    tmp = d / "images" / f"{r['frame']:05d}.part"
                    tmp.write_bytes(z.read(r["file"]))
                    os.replace(tmp, tmp.with_suffix(".jpg"))

    with ThreadPoolExecutor(3) as pool:
        list(pool.map(some, [todo[i::3] for i in range(3)]))
    (d / "rows.json").write_text(json.dumps(rows))


def labels(d):
    os.environ.update(HF_HOME=str(ROOT / "models"), HF_HUB_OFFLINE="1")
    import torch
    from PIL import Image
    from scipy.ndimage import uniform_filter
    from transformers import SegformerForSemanticSegmentation

    files = sorted((d / "images").glob("*.jpg"))
    pics = np.stack([np.asarray(Image.open(f).convert("RGB")) for f in files])
    x = torch.from_numpy(pics).permute(0, 3, 1, 2)
    h, w = x.shape[2:]
    net = SegformerForSemanticSegmentation.from_pretrained(NET, dtype=torch.float16).to("mps").eval()
    mean, std = (torch.tensor(v, device="mps").view(1, 3, 1, 1) for v in ([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]))
    size = (768, round(768 * w / h / 32) * 32)
    out = []
    with torch.inference_mode():
        for i in range(0, len(files), 2):
            y = torch.nn.functional.interpolate(
                (x[i : i + 2].to("mps").float() / 255 - mean) / std, size, mode="bicubic"
            ).half()
            y = net(pixel_values=y).logits.float()
            out.append(torch.nn.functional.interpolate(y, (h, w), mode="bilinear").argmax(1).to(torch.uint8).cpu())
    what = torch.cat(out).numpy()
    grey = np.stack([uniform_filter(p.mean(2).astype(np.float32), 5) for p in pics])
    row, col = np.mgrid[0:h, 0:w]
    fixed = (row > 0.88 * h) & (col < 0.24 * w)
    fixed |= (row > 0.7 * h) & (((what >= PERSON).mean(0) > 0.5) | ((grey.std(0) < 16) & (grey.mean(0) < 60)))
    np.savez_compressed(d / "what.npz", what=what, fixed=fixed)
    (d / "mask").mkdir(exist_ok=True)
    for f, k in zip(files, what):
        Image.fromarray(np.where(fixed | (k >= PERSON) | (k == SKY), 0, 255).astype(np.uint8)).save(
            d / "mask" / f"{f.name}.png"
        )


def place(d):
    import pycolmap

    pycolmap.set_random_seed(0)
    from PIL import Image

    rows = {f"{r['frame']:05d}.jpg": r for r in json.loads((d / "rows.json").read_text())}
    w, h = Image.open(d / "images" / next(iter(rows))).size
    db = d / "db.db"
    first = np.r_[np.array(LENS[:2]) * w, w / 2, h / 2, LENS[2:]]
    tries = []
    for rich in (False, True):
        db.unlink(missing_ok=True)
        extract = pycolmap.FeatureExtractionOptions(num_threads=6)
        extract.sift.max_num_features, extract.sift.peak_threshold = 8192, 0.002 if rich else 0.004
        extract.sift.upright, extract.sift.estimate_affine_shape, extract.sift.domain_size_pooling = True, rich, rich
        reader = pycolmap.ImageReaderOptions(
            camera_model="OPENCV_FISHEYE",
            camera_params=",".join(str(float(v)) for v in first),
            mask_path=str(d / "mask"),
        )
        pycolmap.extract_features(
            db, d / "images", camera_mode=pycolmap.CameraMode.SINGLE, reader_options=reader, extraction_options=extract
        )
        middle = np.mean([(r["x"], r["y"]) for r in rows.values()], axis=0)
        with pycolmap.Database.open(db) as base:
            for i in base.read_all_images():
                spot = [rows[i.name]["x"] - middle[0], rows[i.name]["y"] - middle[1], 0]
                base.write_pose_prior(
                    pycolmap.PosePrior(
                        corr_data_id=i.data_id,
                        position=spot,
                        position_covariance=np.diag([0.09, 0.09, 0.04]),
                        coordinate_system=pycolmap.PosePriorCoordinateSystem.CARTESIAN,
                    )
                )
        match = pycolmap.FeatureMatchingOptions(num_threads=6, guided_matching=rich)
        pycolmap.match_sequential(
            db, matching_options=match, pairing_options=pycolmap.SequentialPairingOptions(overlap=12)
        )
        for free, prior in ((False, False), (True, False), (False, True), (True, True)):
            o = pycolmap.IncrementalPipelineOptions(
                num_threads=6,
                min_model_size=5,
                ba_refine_focal_length=free,
                ba_refine_extra_params=free,
                use_prior_position=prior,
                use_robust_loss_on_prior_position=prior,
            )
            (
                o.mapper.init_min_num_inliers,
                o.mapper.abs_pose_min_num_inliers,
                o.mapper.abs_pose_min_inlier_ratio,
                o.mapper.init_min_tri_angle,
            ) = 40, 15, 0.15, 8
            o.mapper.abs_pose_refine_focal_length = o.mapper.abs_pose_refine_extra_params = free
            (d / "sparse").mkdir(exist_ok=True)
            got = sorted(
                pycolmap.incremental_mapping(db, d / "images", d / "sparse", options=o).values(),
                key=lambda m: -m.num_reg_images(),
            )
            if got:
                focal = next(iter(got[0].cameras.values())).params[0]
                if not free or abs(focal / first[0] - 1) < 0.1:
                    ims = sorted((i for i in got[0].images.values() if i.has_pose), key=lambda i: i.name)
                    step, told = (
                        np.linalg.norm(np.diff(p, axis=0), axis=1)
                        for p in (
                            [i.projection_center() for i in ims],
                            [(rows[i.name]["x"], rows[i.name]["y"]) for i in ims],
                        )
                    )
                    tries.append(
                        (
                            len(ims) - int((np.abs(step * told.sum() / step.sum() - told) > 1).sum()),
                            -got[0].compute_mean_reprojection_error(),
                            got,
                        )
                    )
    db.unlink(missing_ok=True)
    if not tries:
        return {"placed": 0.0}
    tries.sort(key=lambda e: e[:2], reverse=True)
    most = max(e[2][0].num_reg_images() for e in tries)
    tries = [e for e in tries if e[2][0].num_reg_images() >= most - 1]
    for k, (_, _, (best, *_)) in enumerate(tries):
        cam = next(iter(best.cameras.values()))
        ims = sorted((i for i in best.images.values() if i.has_pose), key=lambda i: i.name)
        ids = list(best.points3D)
        where = {k: j for j, k in enumerate(ids)}
        see = [(a, where[p.point3D_id], *p.xy) for a, i in enumerate(ims) for p in i.points2D if p.has_point3D()]
        np.savez(
            d / f"rig{k}.npz",
            names=[i.name for i in ims],
            C=np.array([i.projection_center() for i in ims]),
            W=np.array([i.cam_from_world().rotation.matrix() for i in ims]),
            G=np.array([(rows[i.name]["x"], rows[i.name]["y"]) for i in ims]),
            X=np.array([best.points3D[k].xyz for k in ids]),
            n=np.array([best.points3D[k].track.length() for k in ids]),
            see=np.array(see),
            lens=cam.params,
        )
    ranges = [sorted(int(i.name[:5]) for i in m.images.values() if i.has_pose) for m in tries[0][2]]
    return {
        "placed": most / len(rows),
        "photos": most,
        "of": len(rows),
        "tries": len(tries),
        "even": tries[0][0],
        "error": round(-tries[0][1], 2),
        "ranges": [(r[0], r[-1]) for r in ranges if len(r) >= 8],
    }


def around(G):
    import tile
    from land import CELL, CHUNK, PAD, heights
    from scipy.ndimage import gaussian_filter

    x0, y0 = np.floor(G.min(0) - 70).astype(int)
    x1, y1 = np.ceil(G.max(0) + 70).astype(int)
    ground = np.zeros((y1 - y0, x1 - x0))
    for a in range(x0 // CHUNK, x1 // CHUNK + 1):
        for b in range(y0 // CHUNK, y1 // CHUNK + 1):
            u0, u1, v0, v1 = max(x0, a * CHUNK), min(x1, (a + 1) * CHUNK), max(y0, b * CHUNK), min(y1, (b + 1) * CHUNK)
            if u1 > u0 and v1 > v0:
                ground[v0 - y0 : v1 - y0, u0 - x0 : u1 - x0] = heights(a, b)[0][
                    v0 - b * CHUNK + PAD : v1 - b * CHUNK + PAD, u0 - a * CHUNK + PAD : u1 - a * CHUNK + PAD
                ]
    faces, own = [], []
    for i in range(x0 // CELL - 1, x1 // CELL + 2):
        for j in range(y0 // CELL - 1, y1 // CELL + 2):
            t = json.loads(tile.build(i, j))
            w = np.frombuffer(base64.b64decode(t["walls"]), "<f4").reshape(-1, 8).astype(float)
            faces.append(np.c_[w[:, :4], w[:, 6] + w[:, 4], w[:, 6] + w[:, 5], w[:, 4] == 0])
            own += [t["own"][int(k)] for k in w[:, 7]]
    return gaussian_filter(ground, 1.6), np.array([x0, y0]), np.concatenate(faces), np.array(own)


def between(a, b, p):
    v = b - a
    u = (((p[:, None] - a) * v).sum(2) / (v**2).sum(1)).clip(0, 1)
    return np.linalg.norm(p[:, None] - (a + u[..., None] * v), axis=2)


def fit(d, k):
    from scipy.ndimage import map_coordinates
    from scipy.optimize import least_squares
    from scipy.spatial.transform import Rotation

    (d / "rig.npz").write_bytes((d / f"rig{k}.npz").read_bytes())
    r = np.load(d / "rig.npz")
    W0, C0, G, X, see, n = (r[k] for k in ("W", "C", "G", "X", "see", "n"))
    grid, corner, F, own = around(G)
    at = lambda p: map_coordinates(
        grid, [p[:, 1] - corner[1] - 0.5, p[:, 0] - corner[0] - 0.5], order=1, mode="nearest"
    )
    A, B = F[:, :2], F[:, 2:4]
    out = np.c_[(B - A)[:, 1], -(B - A)[:, 0]]
    faced = (((G[None] - ((A + B) / 2)[:, None]) * out[:, None]).sum(2) > 0).any(1)
    low = (F[:, 6] > 0) & faced & (between(A, B, G).min(0) < 45)
    EA, EB = A[low], B[low]
    if len(EA) < 2:
        return {"wall": 99.0, "ground": 99.0, "length": 9.0}
    what = np.load(d / "what.npz")["what"]
    names = {f.name: k for k, f in enumerate(sorted((d / "images").glob("*.jpg")))}
    what = what[[names[str(k)] for k in r["names"]]]
    h, w = what.shape[1:]
    votes = np.zeros((len(X), 19))
    shot, point = see[:, 0].astype(int), see[:, 1].astype(int)
    np.add.at(votes, (point, what[shot, see[:, 3].astype(int).clip(0, h - 1), see[:, 2].astype(int).clip(0, w - 1)]), 1)
    label, good = votes.argmax(1), n >= 3

    up = -W0[:, 1].mean(0)
    flat = Rotation.align_vectors([[0, 0, 1]], [up / np.linalg.norm(up)])[0].as_matrix()
    a, b = (C0 @ flat.T)[:, :2], G - G.mean(0)
    a = a - a.mean(0)
    U, D, V = np.linalg.svd(b.T @ a)
    S = np.diag([1, np.sign(np.linalg.det(U @ V))])
    R = np.eye(3)
    R[:2, :2] = U @ S @ V
    R = R @ flat
    s = float((D * np.diag(S)).sum() / (a**2).sum())
    t = np.r_[G.mean(0) - s * (R @ C0.mean(0))[:2], 0.0]
    first = lambda p: s * p @ R.T + t
    close = lambda p, far: np.linalg.norm(p[:, None, :2] - G[None], axis=2).min(1) < far
    floor = np.where((n >= 2) & np.isin(label, [ROAD, SIDEWALK]))[0]
    floor = floor[close(first(X[floor]), 18)]
    front = np.where(good & np.isin(label, [BUILDING, WALL]))[0]
    front = front[close(first(X[front]), 40)]
    if len(floor) < 12 or len(front) < 100:
        return {"wall": 99.0, "ground": 99.0, "length": 9.0}
    fl, wl = X[floor], X[front]
    t[2] = np.median(at(first(fl)) - first(fl)[:, 2])
    pivot = C0.mean(0)

    def turn(k):
        return Rotation.from_rotvec(k[:3]).as_matrix() @ R

    def move(k, p):
        return s * math.exp(k[6]) * (p - pivot) @ turn(k).T + (s * R @ pivot + t + k[3:6])

    miss = lambda p: between(EA, EB, p[:, :2]).min(1)

    def cost(k, wall):
        f, c = move(k, fl), move(k, C0)
        return np.r_[
            (f[:, 2] - at(f)) / 0.15 / math.sqrt(len(fl)),
            miss(move(k, wall)) / 0.35 / math.sqrt(len(wall)),
            (c[:, :2] - G).ravel() / 3 / math.sqrt(len(G)),
            k[6] / 0.005,
            (np.mean(c[:, 2] - at(c)) - 1.4) / 0.1,
        ]

    solve = lambda k, scale, evals, wall: (
        least_squares(
            cost,
            k,
            args=(wall,),
            loss="soft_l1",
            f_scale=scale,
            diff_step=1e-3,
            x_scale=[0.02, 0.02, 0.02, 1, 1, 0.3, 0.02],
            max_nfev=evals,
        ).x
    )
    ahead = (G[-1] - G[0]) / np.linalg.norm(G[-1] - G[0])
    side = np.array([-ahead[1], ahead[0]])
    few, tries = wl[:: max(1, len(wl) // 500)], []
    for along in (-4, 0, 4):
        for across in (-4, -2, 0, 2, 4):
            k = np.zeros(7)
            k[3:5] = along * ahead + across * side
            k = solve(solve(k, 0.08, 15, few), 0.03, 15, few)
            tries.append((float(np.minimum(miss(move(k, few)), 1.5).mean()), k))
    z = solve(min(tries, key=lambda e: e[0])[1], 0.03, 30, wl[:: max(1, len(wl) // 3000)])
    C, W, front_at = move(z, C0), W0 @ turn(z).T, move(z, wl)
    f = move(z, fl)
    ground_miss = float(np.median(np.abs(f[:, 2] - at(f))))

    count, total = np.zeros(len(X)), np.zeros(len(X))
    np.add.at(total, point, shot)
    np.add.at(count, point, 1)
    when = (total / np.maximum(count, 1))[front]
    order, knots = np.arange(len(C)), np.linspace(0, len(C) - 1, 8)

    def warp(k, p, i):
        e = np.stack([np.interp(i, knots, c) for c in k.reshape(3, 8)], 1)
        o = np.stack([np.interp(i, order, C[:, j]) for j in (0, 1)], 1)
        v, c, q = p[:, :2] - o, np.cos(e[:, 2]), np.sin(e[:, 2])
        return np.c_[o[:, 0] + e[:, 0] + c * v[:, 0] - q * v[:, 1], o[:, 1] + e[:, 1] + q * v[:, 0] + c * v[:, 1]], e[
            :, 2
        ]

    pick = slice(None, None, max(1, len(front_at) // 2500))

    def bend(k):
        q = k.reshape(3, 8)
        return np.r_[
            miss(warp(k, front_at[pick], when[pick])[0]) / 0.35 / math.sqrt(len(when[pick])),
            (warp(k, C, order)[0] - G).ravel() / 3 / math.sqrt(len(G)),
            (np.diff(q[:2], n=2, axis=1) / 1.5).ravel() / 4,
            (np.diff(q[2], n=2) / 0.05) / 4,
            q[2] / 0.1 / 8,
        ]

    k = least_squares(
        bend,
        np.zeros(24),
        loss="soft_l1",
        f_scale=0.05,
        diff_step=1e-3,
        x_scale=np.r_[np.ones(16), np.full(8, 0.03)],
        max_nfev=40,
    ).x
    wall_miss = float(np.median(miss(warp(k, front_at, when)[0])))
    lens_up = float(np.median(C[:, 2] - at(C)))
    C2, e = warp(k, C, order)
    C = np.c_[C2, at(C2) + lens_up]
    Z = Rotation.from_rotvec(np.c_[np.zeros((len(e), 2)), e]).as_matrix()
    np.savez(
        d / "shape.npz",
        F=F,
        own=own,
        C=C,
        W=W @ Z.transpose(0, 2, 1),
        G=G,
        front=warp(k, front_at, when)[0],
        floor=np.c_[f, f[:, 2] - at(f), label[floor], n[floor]],
    )
    return {
        "ground": round(ground_miss, 2),
        "wall": round(wall_miss, 2),
        "length": round(path_length(C) / path_length(G) - 1, 3),
        "metres": round(path_length(C), 1),
        "tilt": round(math.degrees(np.linalg.norm(z[:3])), 1),
        "lens_height": round(lens_up, 2),
    }


def paint(d):
    import torch
    import torch.nn.functional as N
    from PIL import Image
    from scipy.ndimage import distance_transform_edt

    dev, SHEET, STEPS = "mps", 4096, np.arange(-2.5, 6.6, 0.25)
    CLASH, SPREAD, FAR, WOBBLE, DARK = 0.24, 1.0, 20, 2.2, 0.13
    z, r = np.load(d / "shape.npz"), np.load(d / "rig.npz")
    F, own, cam = z["F"], z["own"], z["C"]
    t = lambda a: torch.tensor(np.asarray(a), dtype=torch.float32, device=dev)
    pics = np.stack([np.asarray(Image.open(d / "images" / str(n)).convert("RGB")) for n in r["names"]])
    pic = torch.from_numpy(pics).permute(0, 3, 1, 2).to(dev).float() / 255
    names = {f.name: k for k, f in enumerate(sorted((d / "images").glob("*.jpg")))}
    k = np.load(d / "what.npz")
    what, fixed = (
        torch.from_numpy(k["what"][[names[str(n)] for n in r["names"]]]).to(dev),
        torch.from_numpy(k["fixed"]).to(dev),
    )
    V, hh, ww = what.shape
    wide = lambda m, s: N.max_pool2d(m[:, None].float(), s, 1, s // 2)
    fine = (
        (1 - wide(what >= PERSON, 13))
        * (1 - wide((what >= POLE) & (what <= PLANT), 5))
        * (1 - wide(what == SKY, 3))
        * (~fixed).float()
        * (what > SIDEWALK)[:, None].float()
    )
    C, W = t(cam), t(z["W"])
    fx, fy, cx, cy, k1, k2, k3, k4 = (float(v) for v in r["lens"])

    def look(P, v):
        q = (P - C[v]) @ W[v].T
        a, b = q[:, 0] / q[:, 2].clamp(min=0.3), q[:, 1] / q[:, 2].clamp(min=0.3)
        s = torch.hypot(a, b).clamp(min=1e-6)
        th = torch.atan(s)
        t2 = th * th
        m = th * (1 + t2 * (k1 + t2 * (k2 + t2 * (k3 + t2 * k4)))) / s
        u, w = fx * a * m + cx, fy * b * m + cy
        ok = (q[:, 2] > 0.3) & (th < 1.12) & (u > 3) & (u < ww - 3) & (w > 3) & (w < hh - 3)
        o = N.grid_sample(
            torch.cat([pic[v], fine[v]])[None],
            torch.stack([u / ww * 2 - 1, w / hh * 2 - 1], 1)[None, None],
            mode="bilinear",
            align_corners=False,
        )[0, :, 0].T
        return o[:, :3], (ok & (o[:, 3] > 0.98)).float(), ok

    A, B = F[:, :2], F[:, 2:4]
    L = np.linalg.norm(B - A, axis=1)
    out = np.c_[(B - A)[:, 1], -(B - A)[:, 0]] / L[:, None]
    dist = between(A, B, cam[:, :2]).min(0)
    faced = (((cam[None, :, :2] - ((A + B) / 2)[:, None]) * out[:, None]).sum(2) > 2).any(1)
    marks = {o for m in json.loads((HERE / "page/models/index.json").read_text()) for o in m["own"]}
    pick = np.where((dist < 45) & faced & (L > 1.2) & (F[:, 5] - F[:, 4] > 2) & ~np.isin(own, list(marks)))[0]
    block = (dist < 60) & (F[:, 6] > 0)
    top_of = {}
    for o, zz in zip(own, F[:, 5]):
        top_of[o] = max(top_of.get(o, -99), zz)
    SA, SB, ST = A[block], B[block], F[block, 5]

    def clear_above(P, c):
        e, f = (c[:2] - P)[:, None], (SB - SA)[None]
        g = SA[None] - P[:, None]
        den = e[..., 0] * f[..., 1] - e[..., 1] * f[..., 0]
        den = np.where(np.abs(den) < 1e-9, 1e-9, den)
        u = (g[..., 0] * f[..., 1] - g[..., 1] * f[..., 0]) / den
        v = (g[..., 0] * e[..., 1] - g[..., 1] * e[..., 0]) / den
        hit = (u > 1e-3) & (u < 0.999) & (v > 0) & (v < 1)
        need = np.where(ST[None] > c[2] - 1, c[2] + (ST[None] + 0.5 - c[2]) / np.maximum(1 - u, 1e-3), -99.0)
        return np.where(hit, need, -99.0).max(1, initial=-99.0)

    sheet, shelf = np.zeros((SHEET, SHEET, 4), np.uint8), [0, 0, 0]

    def spot(w, h):
        if shelf[0] + w + 4 > SHEET:
            shelf[:] = [0, shelf[1] + shelf[2] + 4, 0]
        if shelf[1] + h > SHEET:
            return None
        x, y = shelf[0], shelf[1]
        shelf[0] += w + 4
        shelf[2] = max(shelf[2], h)
        return x, y

    def mix(P, normal, views, clear, shape, px):
        cs, ws = [], []
        for v in views:
            c, m, _ = look(P, v)
            e = C[v] - P
            l = e.norm(dim=1)
            cos = ((e * normal).sum(1) / l).clamp(min=0)
            cs.append(c)
            ws.append(m * clear(v) * (cos > 0.5) * (l < 34) * cos**1.5 / l.clamp(min=2))
        c, w = torch.stack(cs), torch.stack(ws)
        top, ix = w.topk(min(7, len(views)), dim=0)
        some = (top > 0)[..., None]
        med = torch.where(some, c.gather(0, ix[..., None].expand(-1, -1, 3)), torch.nan).nanmedian(0)[0].nan_to_num(0)
        val = (w > 0).float()
        size = max(3, int(0.74 * px) // 2 * 2 + 1)
        soft = lambda x: N.avg_pool2d(x.view(len(views), 1, *shape), size, 1, size // 2, count_include_pad=False).view(
            len(views), -1
        )
        off = soft((c - med).norm(dim=2) * val) / soft(val).clamp(min=1e-3)
        best = w * torch.exp(-((off / 0.13) ** 2))
        f = (best / best.max(0)[0].clamp(min=1e-12)) ** 14 * val
        f = f / f.sum(0).clamp(min=1e-12)
        return (c * f[..., None]).sum(0), (top > 0).sum(0), (off * f).sum(0)

    faces, log, seen_area, done_area, used = [], [], 0.0, 0.0, set()
    height = np.minimum(F[:, 5], F[:, 4] + TALL) - F[:, 4]
    for i in pick[np.argsort(-height[pick] * np.minimum(L[pick], 20))]:
        a, b, z0, H, n, l = A[i], B[i], F[i, 4], height[i], out[i], L[i]
        views = [
            v
            for v in range(V)
            if (cam[v, :2] - a) @ n > 1.5 and between(a[None], b[None], cam[v : v + 1, :2])[0, 0] < 40
        ]
        if len(views) < 2:
            continue
        nu = max(2, int(l * 2))
        us = (np.arange(nu) + 0.5) / nu
        need = {v: t(clear_above(a + (b - a) * us[:, None] + n * 0.05, cam[v])) for v in views}
        base, du, dv, normal = t([*a, z0]), t([*(b - a) / l, 0]), t([0, 0, 1]), t([*n, 0])
        gu, gv = max(4, int(l * 5)), max(4, int(H * 5))
        uu, vv = torch.meshgrid(
            (torch.arange(gu, device=dev) + 0.5) / gu * l, (torch.arange(gv, device=dev) + 0.5) / gv * H, indexing="ij"
        )
        column = (uu.reshape(-1) / l * nu).long().clamp(max=nu - 1)
        P0 = base + uu.reshape(-1, 1) * du + vv.reshape(-1, 1) * dv
        open_at = {v: (P0[:, 2] > need[v][column]).float() for v in views}
        near = min(
            float(np.hypot(*(cam[v, :2] - (a + (b - a) * np.clip((cam[v, :2] - a) @ (b - a) / l**2, 0, 1)))))
            for v in views
        )
        inside = torch.zeros(len(P0), device=dev)
        costs, clashes, wobble = [], [], 0.0
        for o in STEPS:
            P = P0 - normal * float(o)
            cs, ms = [], []
            for v in views:
                c, m, _ = look(P, v)
                e = C[v] - P
                far = e.norm(dim=1)
                cos = (e * normal).sum(1) / far
                cs.append(c)
                ms.append(m * open_at[v] * (cos > 0.42) * (far < 32) * cos / far)
            c, m = torch.stack(cs), torch.stack(ms)
            top, ix = m.topk(min(5, len(views)), dim=0)
            c, w = c.gather(0, ix[..., None].expand(-1, -1, 3)), (top > 0).float()[..., None]
            many = w.sum(0).clamp(min=1)
            mu = (c * w).sum(0) / many
            e = ((c - mu).abs() * w).sum(0) / many
            costs.append(torch.where(many[:, 0] >= 2, e.sum(1), torch.nan).view(gu, gv))
        for v in views:
            e = C[v] - P0
            far = e.norm(dim=1)
            inside = torch.maximum(
                inside, look(P0, v)[2] * open_at[v] * ((e * normal).sum(1) / far > 0.36) * (far < 34)
            )
        view_area = float(inside.mean()) * l * H
        seen_area += view_area
        Q = torch.stack(costs)
        fin = torch.isfinite(Q).float()
        kk = min(25, gu // 2 * 2 - 1)
        smooth = lambda x: N.avg_pool1d(x[:, None], kk, 1, kk // 2, count_include_pad=False)[:, 0]
        jump = 0.07 * np.abs(STEPS[:, None] - STEPS[None])
        offs, sure, low, lean = (
            torch.zeros(1, 1, gu, gv, device=dev),
            torch.zeros(1, 1, gu, gv, device=dev),
            min(gv, 22),
            None,
        )
        for lo, hi in ((low, gv), (0, low)):
            if hi - lo < 5:
                continue
            num, den = (Q.nan_to_num(0) * fin)[:, :, lo:hi].sum(2), fin[:, :, lo:hi].sum(2)
            cu = (smooth(num) / smooth(den).clamp(min=1e-3)).cpu().numpy()
            few, raw = (smooth(den) < (hi - lo) * 0.12).cpu().numpy(), cu
            cu = np.where(few, 0.2, cu) + np.abs(STEPS[:, None] - (np.zeros(gu) if lean is None else lean)[None]) * (
                0.0012 if lean is None else 0.004
            )
            D, back = cu[:, 0].copy(), []
            for q in range(1, gu):
                e = D[None] + jump
                m = e.argmin(1)
                back.append(m)
                D = e[np.arange(len(STEPS)), m] + cu[:, q]
            m = int(D.argmin())
            walk = [m]
            for bk in back[::-1]:
                m = int(bk[m])
                walk.append(m)
            path = np.array(walk[::-1])
            trust = ~few[path, np.arange(gu)] & (raw[path, np.arange(gu)] < CLASH)
            sure[0, 0, :, lo:hi] = t(trust)[:, None]
            clashes += raw[path, np.arange(gu)][~few[path, np.arange(gu)]].tolist()
            if trust.any() and lean is None:
                wobble = float(np.ptp(np.percentile(STEPS[path[trust]], [10, 90])))
            walk = np.convolve(np.pad(STEPS[np.array(walk[::-1])], 8, mode="edge"), np.ones(17) / 17, "valid")
            lean = walk if lean is None else lean
            offs[0, 0, :, lo:hi] = t(walk)[:, None]
        px = float(np.clip(1.15 * fx / max(near, 3), 14, 34))
        w, h = max(4, min(SHEET - 4, int(l * px))), max(4, int(H * px))
        vv, uu = torch.meshgrid(
            (torch.arange(h, device=dev) + 0.5) / h * H, (torch.arange(w, device=dev) + 0.5) / w * l, indexing="ij"
        )
        of = N.grid_sample(
            offs.transpose(2, 3),
            torch.stack([uu / l * 2 - 1, vv / H * 2 - 1], 2)[None],
            align_corners=False,
            padding_mode="border",
            mode="nearest",
        )[0, 0]
        P = base + uu.reshape(-1, 1) * du + vv.reshape(-1, 1) * dv - of.reshape(-1, 1) * normal
        column = (uu.reshape(-1) / l * nu).long().clamp(max=nu - 1)
        height_at = z0 + vv.reshape(-1)
        col, have, off = mix(P, normal, views, lambda v: (height_at > need[v][column]).float(), (h, w), px)
        seen = (have >= 1).view(h, w) & (N.interpolate(sure.transpose(2, 3), (h, w), mode="nearest")[0, 0] > 0)
        part = float(seen.float().mean())
        note = f"{own[i]} {l:.0f}x{H:.0f} m near {near:.0f} seen {100 * part:.0f}% clash {np.median(clashes or [9]):.3f} {np.percentile(clashes or [9], 90):.3f} depth {offs.min():.1f}..{offs.max():.1f} wobble {wobble:.1f} px {px:.0f}"
        if (
            part < 0.08
            or near > FAR
            or wobble > WOBBLE
            or np.median(clashes) > 0.21
            or float(col[seen.view(-1)].mean(1).median()) < DARK
        ):
            log.append("skip " + note)
            continue
        cover = seen.cpu().numpy()
        tops = np.where(cover.sum(1) > 0.5 * cover.sum(1).max())[0]
        r1 = min(h, int(tops[-1]) + 1)
        cols = np.where(cover[:r1].mean(0) > 0.45)[0]
        if len(cols) < min(15 * px, 0.6 * w) or r1 < min(3 * px, 0.6 * h):
            log.append("small " + note)
            continue
        c0, c1 = int(cols[0]), int(cols[-1]) + 1
        where = spot(c1 - c0, r1)
        if where is None:
            log.append("full " + note)
            continue
        gap, near_ix = distance_transform_edt(~cover, sampling=(1, 2), return_indices=True)
        full = col.view(h, w, 3)[torch.from_numpy(near_ix[0]).to(dev), torch.from_numpy(near_ix[1]).to(dev)]
        blur = N.interpolate(
            N.avg_pool2d(N.pad(full.permute(2, 0, 1)[None], (16, 16, 16, 16), mode="replicate"), 33, 8),
            (h, w),
            mode="bilinear",
        )[0].permute(1, 2, 0)
        share = t(np.clip(gap / (1.2 * px), 0, 1))[..., None]
        rim = np.ones((h, w))
        if c0 > 0.3 * px:
            rim *= np.clip((np.arange(w) - c0) / (0.4 * px), 0, 1)
        if c1 < w - 0.3 * px:
            rim *= np.clip((c1 - np.arange(w)) / (0.4 * px), 0, 1)
        if r1 < h - 0.3 * px:
            rim *= np.clip((r1 - np.arange(h)) / (0.4 * px), 0, 1)[:, None]
        soft = t(np.clip(1 - (gap / px - SPREAD / 2) / (SPREAD / 2), 0, 1) * rim)[..., None]
        im = (
            (torch.cat([full * (1 - share) + blur * share, soft], 2).clamp(0, 1) * 255)
            .byte()[:r1, c0:c1]
            .flip(0)
            .cpu()
            .numpy()
        )
        x, y = where
        sheet[y : y + r1, x : x + c1 - c0] = im
        faces.append(
            [
                *(a + (b - a) * c0 / w),
                *(a + (b - a) * c1 / w),
                z0,
                F[i, 5],
                0,
                x,
                y,
                c1 - c0,
                r1,
                *col[seen.view(-1)].mean(0).cpu().numpy(),
                H * r1 / h,
                0,
                0,
            ]
        )
        used.add(int(own[i]))
        done_area += float(cover[:r1, c0:c1].sum()) / px**2
        faces[-1][15] = float(cover[:r1, c0:c1].mean())
        log.append(note)
    rows = min(SHEET, shelf[1] + shelf[2] + 8)
    faces = np.array(faces, float).reshape(-1, 17)
    faces[:, [7, 9]] /= SHEET
    faces[:, [8, 10]] /= rows
    ahead = cam[-1, :2] - cam[0, :2]
    far = float(np.linalg.norm(ahead))
    ahead = ahead / far
    side = np.array([-ahead[1], ahead[0]])
    b = io.BytesIO()
    Image.fromarray(sheet[:rows]).save(b, "WEBP", quality=86, method=4, exact=True)
    (d / "ride.json").write_text(
        json.dumps(
            {
                "own": sorted(used),
                "faces": base64.b64encode(faces.astype("<f4").tobytes()).decode(),
                "cam": cam.round(3).tolist(),
                "street": {
                    "o": (cam[0, :2] - ahead * 14 - side * 22).tolist(),
                    "d": ahead.tolist(),
                    "l": far + 28,
                    "w": 44,
                },
                "wall": "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode(),
            }
        )
    )
    Image.fromarray(sheet[:rows]).convert("RGB").resize((SHEET // 2, max(1, rows // 2))).save(d / "walls.png")
    (d / "walls.txt").write_text("\n".join(log))
    return {
        "painted": round(done_area / max(seen_area, 1e-6), 3),
        "walls": len(faces),
        "area": round(done_area),
        "sheet": rows,
    }


def alone(step, *what):
    with ProcessPoolExecutor(1, mp_context=get_context("spawn")) as pool:
        return pool.submit(step, *what).result()


def verdict(m):
    if m.get("placed", 0) < RULE["placed"]:
        return f"only {100 * m.get('placed', 0):.0f} % of photos placed"
    if m["ground"] > RULE["ground"]:
        return f"ground miss {m['ground']} m"
    if m["wall"] >= RULE["wall"]:
        return f"wall miss {m['wall']} m"
    if abs(m["length"]) > RULE["length"]:
        return f"length off by {100 * m['length']:.0f} %"
    if m.get("walls") == 0:
        return "no wall to paint"
    if m.get("painted", 1) < RULE["painted"]:
        return f"only {100 * m['painted']:.0f} % of the walls in view painted"
    return ""


def pack(faces):
    return base64.b64encode(faces.astype("<f4").tobytes()).decode()


def unpack(ride):
    return np.frombuffer(base64.b64decode(ride["faces"]), "<f4").reshape(-1, 17).astype(float)


def put(name, ride):
    tmp = RUNS / f"{name}.json"
    tmp.write_text(json.dumps(ride))
    os.replace(tmp, RIDES / f"{name}.json")


def share(name, ride):
    with open(RUNS / "lock", "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        mine, value = unpack(ride), lambda f: np.linalg.norm(f[2:4] - f[:2]) * f[14] * f[15]
        for other in RIDES.glob("*.json"):
            if other.stem in (name, FIRST):
                continue
            theirs = json.loads(other.read_text())
            yours, lost = unpack(theirs), False
            for f in mine:
                for g in yours:
                    along = f[2:4] - f[:2]
                    size = np.linalg.norm(along)
                    along = along / size
                    u, v = (g[:2] - f[:2]) @ along, (g[2:4] - f[:2]) @ along
                    off = abs(np.cross([*along, 0], [*(g[:2] - f[:2]), 0])[2]) + abs(
                        np.cross([*along, 0], [*(g[2:4] - f[:2]), 0])[2]
                    )
                    if (
                        f[7] < 0
                        or g[7] < 0
                        or off > 0.6
                        or min(size, v) - max(0, u) < 0.25 * min(size, abs(v - u))
                        or min(f[4] + f[14], g[4] + g[14]) <= max(f[4], g[4])
                    ):
                        continue
                    if value(f) > value(g):
                        g[7], lost = -1, True
                    else:
                        f[7] = -1
            if lost and (yours[:, 7] >= 0).any():
                put(other.stem, theirs | {"faces": pack(yours)})
            elif lost:
                other.unlink()
        left = mine[mine[:, 7] >= 0]
        if len(left):
            put(name, ride | {"faces": pack(left)})
        elif (RIDES / f"{name}.json").exists():
            (RIDES / f"{name}.json").unlink()
        return len(left), round(float(np.linalg.norm(left[:, 2:4] - left[:, :2], axis=1).sum()), 1)


def one(seq, rows, publish=True, whole=True):
    t, a, b, m, why = time.time(), rows[0]["frame"], rows[-1]["frame"], {}, ""
    name = f"{seq}_{a}_{b}"
    d = RUNS / name
    try:
        fetch(d, rows)
        if not (d / "what.npz").exists():
            alone(labels, d)
        m = alone(place, d)
        why, fits = verdict({"ground": 0, "wall": 0, "length": 0} | m), []
        for k in range(0 if why else m["tries"]):
            fits.append(alone(fit, d, k) | {"try": k})
            why = verdict(m | fits[-1])
            if not why:
                m |= fits[-1] | alone(paint, d)
                why = verdict(m)
                break
        else:
            if fits:
                m |= min(
                    fits,
                    key=lambda f: (
                        f["ground"] / RULE["ground"] + f["wall"] / RULE["wall"] + abs(f["length"]) / RULE["length"]
                    ),
                )
                why = verdict(m)
    except Exception as e:
        (d / "error.txt").write_text(traceback.format_exc())
        why = "failed: " + repr(e)[:160]
    if not why and publish:
        m["walls"], m["front"] = share(name, json.loads((d / "ride.json").read_text()))
        why = "" if m["walls"] else "every wall is better in another run"
    line = f"{'REFUSED ' + why if why else 'PUBLISHED' if publish else 'GOOD'} | {name} | {round(path_length([(r['x'], r['y']) for r in rows]))} m GPS | {json.dumps(m)} | {time.time() - t:.0f} s"
    with open(RUNS / "results.txt", "a") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        f.write(line + "\n")
    print(line, flush=True)
    if whole and m.get("placed", 1) < RULE["placed"]:
        for lo, hi in m.get("ranges", []):
            piece = [r for r in rows if lo <= r["frame"] <= hi]
            images = RUNS / f"{seq}_{lo}_{hi}" / "images"
            images.mkdir(parents=True, exist_ok=True)
            for r in piece:
                if not (images / f"{r['frame']:05d}.jpg").exists():
                    os.link(d / "images" / f"{r['frame']:05d}.jpg", images / f"{r['frame']:05d}.jpg")
            one(seq, piece, publish, False)


def every():
    todo = []
    for seq, a, b in LIST:
        for part in parts([r for r in frames(seq) if a <= r["frame"] <= b]):
            todo.append((min(math.dist((r["x"], r["y"]), PARLIAMENT) for r in part), seq, part))
    todo.sort(key=lambda e: e[0])
    done = (RUNS / "results.txt").read_text()
    with ThreadPoolExecutor(1) as pool:
        for _, seq, part in todo:
            if "--again" in sys.argv or f" {seq}_{part[0]['frame']}_{part[-1]['frame']} " not in done:
                pool.submit(one, seq, part)


if __name__ == "__main__":
    if sys.argv[1] == "all":
        every()
        sys.exit()
    if sys.argv[1] == "publish":
        for name in sys.argv[2:]:
            print(name, share(name, json.loads((RUNS / name / "ride.json").read_text())))
        sys.exit()
    seq, a, b = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    for part in parts([r for r in frames(seq) if a <= r["frame"] <= b]):
        one(seq, part, publish=seq != FIRST and "--keep" not in sys.argv)
