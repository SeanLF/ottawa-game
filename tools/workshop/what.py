import pathlib
import sys
import time

import numpy as np
import torch
from PIL import Image
from transformers import SegformerForSemanticSegmentation as S
from transformers import SegformerImageProcessor as P

src = pathlib.Path(sys.argv[1])
name = "nvidia/segformer-b5-finetuned-cityscapes-1024-1024"
(src / "what").mkdir(exist_ok=True)
t = time.time()
proc = P.from_pretrained(name)
net = S.from_pretrained(name).to("mps").eval()
seen = np.zeros(19)
for f in sorted((src / "images").glob("*.jpg")):
    pic = Image.open(f).convert("RGB")
    with torch.no_grad():
        o = net(**proc(images=pic, return_tensors="pt").to("mps")).logits
    k = torch.nn.functional.interpolate(o, pic.size[::-1], mode="bilinear").argmax(1)[0].cpu().numpy().astype(np.uint8)
    seen += np.bincount(k.ravel(), minlength=19)
    Image.fromarray(k).save(src / "what" / (f.stem + ".png"))
n = "road sidewalk building wall fence pole light sign plants terrain sky person rider car truck bus train motorbike bicycle".split()
print(
    round(time.time() - t, 1),
    "s",
    {a: round(100 * b / seen.sum(), 1) for a, b in zip(n, seen) if b / seen.sum() > 0.001},
)
