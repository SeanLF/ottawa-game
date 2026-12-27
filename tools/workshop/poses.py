import pathlib
import sys
import time

import pycolmap

d = pathlib.Path(sys.argv[1])
t = time.time()
db = d / "db.db"
if db.exists():
    db.unlink()
o = pycolmap.FeatureExtractionOptions()
o.num_threads = 6
r = pycolmap.ImageReaderOptions()
r.camera_model = "SIMPLE_RADIAL"
pycolmap.extract_features(
    db, d / "images", camera_mode=pycolmap.CameraMode.SINGLE, reader_options=r, extraction_options=o
)
p = pycolmap.SequentialPairingOptions()
p.overlap = 12
p.quadratic_overlap = True
m = pycolmap.FeatureMatchingOptions()
m.num_threads = 6
pycolmap.match_sequential(db, matching_options=m, pairing_options=p)
print("matched", round(time.time() - t), "s", flush=True)
(d / "sparse").mkdir(exist_ok=True)
got = pycolmap.incremental_mapping(db, d / "images", d / "sparse")
for i, g in got.items():
    print(
        "MODEL",
        i,
        g.num_reg_images(),
        "pictures",
        g.num_points3D(),
        "points, error",
        round(g.compute_mean_reprojection_error(), 2),
        "px",
    )
print("done", round(time.time() - t), "s")
