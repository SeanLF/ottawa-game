import pathlib
import shutil
import sys

import numpy as np
import pycolmap
from PIL import Image

t, model = sys.argv[1:]
d = pathlib.Path(t)
out = d / "flat2"
r = pycolmap.Reconstruction(d / model)
c = list(r.cameras.values())[0]
print(t, c.model, [round(x, 3) for x in c.params], c.width, c.height)
o = pycolmap.UndistortCameraOptions()
o.blank_pixels = 0.0
o.max_scale = 1.6
o.max_image_size = 1100
pycolmap.undistort_images(out, d / model, d / "images", undistort_options=o)
s = out / "sparse"
z = s / "0"
z.mkdir(exist_ok=True)
for f in list(s.glob("*.bin")):
    shutil.move(f, z / f.name)
im = sorted((out / "images").glob("*.jpg"))
w, h = Image.open(im[0]).size
print("flat", len(im), w, h)
m = np.full((h, w), 255, np.uint8)
m[int(h * 0.90) :, : int(w * 0.2)] = 0
if t == "winter":
    m[int(h * 0.42) :, : int(w * 0.27)] = 0
(out / "masks").mkdir(exist_ok=True)
for f in im:
    Image.fromarray(m).save(out / "masks" / (f.stem + ".png"))
P = np.array([i.projection_center() for i in r.images.values() if i.has_pose])
print("path length units", round(float(np.linalg.norm(np.diff(P, axis=0), axis=1).sum()), 1))
