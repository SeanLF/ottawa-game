import os
import pathlib
import sys
import time

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
os.environ.update(HF_HOME=str(WORKSHOP / "models"), HF_HUB_OFFLINE="1")
import numpy as np
import torch
from PIL import Image
from transformers import SegformerForSemanticSegmentation

home = pathlib.Path(sys.argv[1])
out = home / "what"
out.mkdir(exist_ok=True)
net = (
    SegformerForSemanticSegmentation.from_pretrained(
        "nvidia/segformer-b5-finetuned-cityscapes-1024-1024", dtype=torch.float16
    )
    .to("mps")
    .eval()
)
mean, std = (torch.tensor(v, device="mps").view(1, 3, 1, 1) for v in ([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]))
start, n = time.time(), 0
for f in sorted((home / "raw").glob("*.jpg")):
    if (out / f"{f.stem}.png").exists():
        continue
    x = (
        torch.from_numpy(np.asarray(Image.open(f).convert("RGB").resize((1366, 1024), Image.LANCZOS)).copy())
        .permute(2, 0, 1)[None]
        .to("mps")
        .float()
        / 255
    )
    with torch.inference_mode():
        y = net(pixel_values=((x - mean) / std).half()).logits.float()
        k = torch.nn.functional.interpolate(y, (720, 960), mode="bilinear").argmax(1)[0].to(torch.uint8).cpu().numpy()
    Image.fromarray(k).save(out / f"{f.stem}.png")
    n += 1
print(n, "photos labelled in", round(time.time() - start, 1), "s")
