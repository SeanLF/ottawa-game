import json
import pathlib
import sys
import time

import numpy as np
import pycolmap
from PIL import Image

home = pathlib.Path(sys.argv[1])
rows = (
    {r["file"]: r for r in json.loads((home / "credits.json").read_text())} if (home / "credits.json").exists() else {}
)
names = sorted(f.name for f in (home / "raw").glob("*.jpg") if (home / "what" / f"{f.stem}.png").exists())
masks = home / "keep"
masks.mkdir(exist_ok=True)
u, v = np.meshgrid(np.arange(960), np.arange(720))
bars = (v > 335) & ((u < 190) | (u > 735))
for n in names:
    k = np.asarray(Image.open(home / "what" / f"{n[:-4]}.png"))
    Image.fromarray((((k < 10) & ~bars) * 255).astype(np.uint8)).resize(
        Image.open(home / "raw" / n).size, Image.NEAREST
    ).save(masks / f"{n}.png")
db = home / "db.db"
start = time.time()
reader = pycolmap.ImageReaderOptions(
    mask_path=masks, camera_model="OPENCV_FISHEYE", camera_params="880,880,960,720,0,0,0,0"
)
o = pycolmap.FeatureExtractionOptions(num_threads=3)
o.sift.max_num_features = 10000
o.sift.peak_threshold = 0.004
pycolmap.extract_features(
    db,
    home / "raw",
    image_names=names,
    camera_mode=pycolmap.CameraMode.SINGLE,
    reader_options=reader,
    extraction_options=o,
)
print("features", round(time.time() - start), "s", flush=True)
where = {n: (float(n[:-4]), *json.loads((home / "gps.json").read_text())[n]) for n in names}
pairs = [
    (a, b)
    for i, a in enumerate(names)
    for b in names[i + 1 :]
    if abs(where[a][0] - where[b][0]) < 14 or np.hypot(where[a][1] - where[b][1], where[a][2] - where[b][2]) < 28
]
(home / "pairs.txt").write_text("\n".join(f"{a} {b}" for a, b in pairs))
m = pycolmap.FeatureMatchingOptions(num_threads=3, guided_matching=True)
pycolmap.match_image_pairs(
    db, matching_options=m, pairing_options=pycolmap.ImportedPairingOptions(match_list_path=home / "pairs.txt")
)
print(len(pairs), "pairs matched", round(time.time() - start), "s", flush=True)
(home / "sparse").mkdir(exist_ok=True)
for i, g in pycolmap.incremental_mapping(db, home / "raw", home / "sparse").items():
    c = next(iter(g.cameras.values()))
    got = sorted(int(x.name[:-4]) for x in g.images.values() if x.has_pose)
    print(
        "MODEL",
        i,
        len(got),
        "of",
        len(names),
        "photos",
        g.num_points3D(),
        "points, error",
        round(g.compute_mean_reprojection_error(), 2),
        "px, seen by",
        round(g.compute_mean_track_length(), 1),
        [round(float(x), 3) for x in c.params],
        got[0],
        got[-1],
        round(time.time() - start),
        "s",
        flush=True,
    )
