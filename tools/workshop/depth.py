import pathlib
import sys

import numpy as np
import torch
from PIL import Image
from transformers import AutoImageProcessor as P
from transformers import AutoModelForDepthEstimation as M

src = pathlib.Path(sys.argv[1])
name = "depth-anything/Depth-Anything-V2-Large-hf"
(src / "depth").mkdir(exist_ok=True)
proc = P.from_pretrained(name)
net = M.from_pretrained(name).to("mps").eval()
for f in sorted((src / "images").glob("*.jpg")):
    pic = Image.open(f).convert("RGB")
    with torch.no_grad():
        o = net(**proc(images=pic, return_tensors="pt").to("mps")).predicted_depth
    np.save(
        src / "depth" / (f.stem + ".npy"),
        torch.nn.functional.interpolate(o[None].float(), pic.size[::-1], mode="bicubic")[0, 0]
        .cpu()
        .numpy()
        .astype(np.float32),
    )
print("depth", len(list((src / "depth").glob("*.npy"))))
