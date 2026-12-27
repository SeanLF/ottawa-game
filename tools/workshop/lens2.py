import pathlib
import sys
import time

import pycolmap

t, model, first = sys.argv[1:]
d = pathlib.Path(t)
w = d / ("lens_" + model)
w.mkdir(exist_ok=True)
db = w / "db.db"
if db.exists():
    db.unlink()
s = time.time()
T = []
o = pycolmap.FeatureExtractionOptions()
o.num_threads = 12
o.sift.peak_threshold = 0.004
o.sift.max_num_features = 8192
r = pycolmap.ImageReaderOptions()
r.camera_model = model
r.camera_params = first
pycolmap.extract_features(
    db, d / "images", camera_mode=pycolmap.CameraMode.SINGLE, reader_options=r, extraction_options=o
)
T.append(time.time() - s)
p = pycolmap.SequentialPairingOptions()
p.overlap = 12
m = pycolmap.FeatureMatchingOptions()
m.num_threads = 12
pycolmap.match_sequential(db, matching_options=m, pairing_options=p)
T.append(time.time() - s)
(w / "sparse").mkdir(exist_ok=True)
g = max(pycolmap.incremental_mapping(db, d / "images", w / "sparse").items(), key=lambda x: x[1].num_reg_images())
c = list(g[1].cameras.values())[0]
print(
    "LENS",
    t,
    model,
    "model",
    g[0],
    g[1].num_reg_images(),
    "pictures",
    g[1].num_points3D(),
    "points",
    round(g[1].compute_mean_reprojection_error(), 2),
    "px, seen by",
    round(g[1].compute_mean_track_length(), 1),
    [round(float(x), 3) for x in c.params],
    round(time.time() - s, 1),
    "s; features, matched at",
    [round(x, 1) for x in T],
)
