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

home, run, wide = pathlib.Path(sys.argv[1]), sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 0.6
calm = Gentle()
cap(torch)
calm.go()
z = np.load(home / "flat" / "cams.npz")
names, K = [str(n) for n in z["names"]], z["K"]
if run == "start":
    s = np.load(home / "start.npz")
    n = torch.nn.functional.normalize(torch.from_numpy(s["normal"]), dim=1)
    q = torch.nn.functional.normalize(
        torch.stack([1 + n[:, 2], -n[:, 1], n[:, 0], torch.zeros(len(n))], 1) + 1e-6, dim=1
    )
    m = Gaussian2DModel(
        torch.from_numpy(s["at"]),
        scales=(torch.from_numpy(s["size"]) * wide)[:, None].repeat(1, 2),
        quats=q,
        colors=torch.from_numpy(s["colour"]),
        opacities=torch.full((len(n),), 0.9),
        sh_degree=0,
    ).to("mps")
else:
    s = torch.load(home / "runs" / run / "state.pt", map_location="cpu", weights_only=True)
    m = Gaussian2DModel(s["means"], sh_degree=1)
    m._set_rows(s["rows"])
    m = m.to("mps")
    m.active_sh_degree = s["bands"]
rows, score = [], []
with torch.no_grad():
    for n in ("190.jpg", "191.jpg", "204.jpg", "230.jpg", "248.jpg", "249.jpg", "272.jpg", "273.jpg"):
        i = names.index(n)
        c = Camera(
            torch.tensor(z["R"][i], dtype=torch.float32),
            torch.tensor(z["t"][i], dtype=torch.float32),
            K[0, 0] / 2,
            K[0, 0] / 2,
            400,
            300,
            800,
            600,
        ).to("mps")
        x = render_2dgs(m, c, background=torch.tensor([1.0, 0, 1.0], device="mps"))
        x = x if isinstance(x, torch.Tensor) else x.image
        real = (
            torch.from_numpy(np.array(Image.open(home / "flat" / "images" / n).resize((800, 600)))).to("mps").float()
            / 255
        )
        k = (
            torch.from_numpy(
                np.array(Image.open(home / "flat" / "keep" / f"{n[:-4]}.png").resize((800, 600), Image.NEAREST))
            ).to("mps")
            == 1
        )
        x = x * torch.exp(torch.tensor(z["gain"][i], dtype=torch.float32, device="mps"))
        score.append((n, round(-10 * torch.log10((x.clamp(0, 1) - real)[k].square().mean()).item(), 1)))
        rows.append(torch.cat([real, x.clamp(0, 1)], 1))
    save_image(torch.cat([torch.cat(rows[:4], 0), torch.cat(rows[4:], 0)], 1), home / "runs" / f"probe_{run}.png")
print(score, m.num_points)
