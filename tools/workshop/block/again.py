import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import numpy as np
import torch
from gentle import Gentle, cap
from metalsplat import Gaussian2DModel, render_2dgs
from metalsplat.camera import Camera
from metalsplat.training import save_image
from PIL import Image

home, run = pathlib.Path(sys.argv[1]), sys.argv[2]
calm = Gentle()
cap(torch)
calm.go()
z = np.load(home / "flat" / "cams.npz")
names, K, mid = [str(n) for n in z["names"]], z["K"], np.array(json.loads((home / "mid.json").read_text()))
s = torch.load(home / "runs" / run / "state.pt", map_location="cpu", weights_only=True)
m = Gaussian2DModel(s["means"], sh_degree=1)
m._set_rows(s["rows"])
m = m.to("mps")
m.active_sh_degree = s["bands"]
cam = lambda R, t, f, w, h: Camera(
    torch.tensor(R, dtype=torch.float32), torch.tensor(t, dtype=torch.float32), f, f, w / 2, h / 2, w, h
).to("mps")
grey, book, score = torch.tensor([0.62, 0.72, 0.82], device="mps"), json.loads((home / "views.json").read_text()), []
with torch.no_grad():
    for n in book["held"]:
        i = names.index(n)
        x = render_2dgs(m, cam(z["R"][i], z["t"][i], K[0, 0] / 2, 800, 600), background=grey, return_aux=True)
        real = (
            torch.from_numpy(np.array(Image.open(home / "flat" / "images" / n).resize((800, 600), Image.LANCZOS)))
            .to("mps")
            .float()
            / 255
        )
        k = (
            torch.from_numpy(
                np.array(Image.open(home / "flat" / "keep" / f"{n[:-4]}.png").resize((800, 600), Image.NEAREST))
            ).to("mps")
            == 1
        )
        solid = k & (1 - x.final_T > 0.9)
        g = (x.image[solid] * real[solid]).sum(0) / x.image[solid].square().sum(0).clamp_min(1e-6)
        y = (x.image * g).clamp(0, 1)
        score.append(round(-10 * torch.log10((y - real)[k].square().mean()).item(), 1))
        save_image(torch.cat([real, y], 1), home / "runs" / run / f"held_{n[:-4]}.png")
    for v in book["views"]:
        c, q = np.cos(v["angle"]), np.sin(v["angle"])
        R = np.array([[q, -c, 0], [0, 0, -1], [c, q, 0]])
        x = render_2dgs(
            m,
            cam(R, -R @ (np.array([v["x"], v["y"], v["z"]]) - mid), 360 / np.tan(np.radians(34)), 1280, 720),
            background=grey,
        )
        save_image(x if isinstance(x, torch.Tensor) else x.image, home / "runs" / run / f"view_{v['view']}.png")
print(run, "step", s["step"], "kept out", score, "mean", round(float(np.mean(score)), 1))
