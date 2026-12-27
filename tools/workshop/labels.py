import pathlib
import sys
import time

import numpy as np
import torch
from PIL import Image
from transformers import SegformerForSemanticSegmentation as S

t0 = time.time()
d = pathlib.Path(sys.argv[1])
name = sys.argv[2]
B = int(sys.argv[3])
half = torch.float16
I = torch.nn.functional.interpolate
(d / "what").mkdir(exist_ok=True)
net = S.from_pretrained(name, dtype=half).to("mps").eval()
fs = sorted((d / "images").glob("*.jpg"))
x = torch.from_numpy(np.stack([np.asarray(Image.open(f).convert("RGB")) for f in fs])).permute(0, 3, 1, 2)
mean, std = [torch.tensor(v, device="mps").view(1, 3, 1, 1) for v in ([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])]
t1 = time.time()
h, w = x.shape[2:]
out = []
with torch.inference_mode():
    for i in range(0, len(fs), B):
        y = I((x[i : i + B].to("mps").float() / 255 - mean) / std, (768, 1024), mode="bicubic").to(half)
        out.append(I(net(pixel_values=y).logits.float(), (h, w), mode="bilinear").argmax(1).to(torch.uint8).cpu())
k = torch.cat(out).numpy()
np.savez_compressed(d / "what.npz", what=k, names=[f.name for f in fs])
print(f"labels: load {t1 - t0:.1f}, run {time.time() - t1:.1f} s, people and cars {100 * (k >= 11).mean():.1f} %")
