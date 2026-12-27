import pathlib

import pycolmap

W = pathlib.Path("winter")
r = pycolmap.Reconstruction(W / "sparse/2")
for i in list(r.images.values()):
    if i.name < "00094.jpg":
        r.deregister_frame(i.frame_id)
o = W / "good"
o.mkdir(exist_ok=True)
r.write(o)
print("kept", r.num_reg_images(), r.num_points3D())
