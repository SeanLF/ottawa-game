import pathlib
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import torch
from PIL import Image
from transformers import AutoModelForDepthEstimation as M
from transformers import SegformerForSemanticSegmentation as S

t0 = time.time()
src = pathlib.Path(sys.argv[1])
what_name, depth_name, B = sys.argv[2], sys.argv[3], int(sys.argv[4])
half = torch.float16
I = torch.nn.functional.interpolate
for n in ("what", "depth"):
    (src / n).mkdir(exist_ok=True)
S1 = S.from_pretrained(what_name, dtype=half).to("mps").eval()
D1 = M.from_pretrained(depth_name, dtype=half).to("mps").eval()
t1 = time.time()
fs = sorted((src / "images").glob("*.jpg"))
pool = ThreadPoolExecutor(8)
pics = list(pool.map(lambda f: np.asarray(Image.open(f).convert("RGB")), fs))
h, w = pics[0].shape[:2]
t2 = time.time()
mean, std = [torch.tensor(x, device="mps").view(1, 3, 1, 1) for x in ([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])]
jobs = []
a = b = 0
near = lambda x, k: max(k, round(x / k) * k)
dh = 518
dw = near(w * 518 / h, 14)
sw = 1024
sh = near(h * 1024 / w, 32)
with torch.inference_mode():
    for i in range(0, len(fs), B):
        x = (torch.from_numpy(np.stack(pics[i : i + B])).to("mps").permute(0, 3, 1, 2).float() / 255 - mean) / std
        t = time.time()
        k = (
            I(
                S1(pixel_values=I(x, (sh, sw), mode="bilinear", antialias=True).to(half)).logits.float(),
                (h, w),
                mode="bilinear",
            )
            .argmax(1)
            .to(torch.uint8)
            .cpu()
            .numpy()
        )
        a += time.time() - t
        t = time.time()
        z = (
            I(
                D1(pixel_values=I(x, (dh, dw), mode="bicubic", antialias=True).to(half))
                .predicted_depth[:, None]
                .float(),
                (h, w),
                mode="bicubic",
            )[:, 0]
            .cpu()
            .numpy()
        )
        b += time.time() - t
        for f, q, y in zip(fs[i : i + B], k, z):
            jobs += [
                pool.submit(Image.fromarray(q).save, src / "what" / (f.stem + ".png")),
                pool.submit(np.save, src / "depth" / (f.stem + ".npy"), y.astype(np.float32)),
            ]
[j.result() for j in jobs]
print(
    f"load models {t1 - t0:.1f}  read {t2 - t1:.1f}  labels {a:.1f}  depth {b:.1f}  whole {time.time() - t0:.1f} s, bad depth {int(sum(~np.isfinite(np.load(src / 'depth' / (f.stem + '.npy'))).all() for f in fs))}"
)
