import argparse
import json
import pathlib
import sys
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import numpy as np
import torch
from gentle import Gentle, cap
from metalsplat import Gaussian2DModel, render_2dgs
from metalsplat.camera import Camera
from metalsplat.densify2dgs import densify_and_prune_2dgs
from metalsplat.export2dgs import save_ply
from metalsplat.losses import normal_consistency_loss, ssim
from metalsplat.optim import SparseAdam, sh_lr_scale
from metalsplat.training import GaussianTrainingState, save_image
from PIL import Image

a = argparse.ArgumentParser()
a.add_argument("home", type=pathlib.Path)
a.add_argument("name")
a.add_argument("--steps", type=int, default=6000)
a.add_argument("--minutes", type=float, default=10)
a.add_argument("--shrink", type=int, default=2)
a.add_argument("--most", type=int, default=1200000)
a.add_argument("--start", type=int, default=700000)
a.add_argument("--bands", type=int, default=1)
a.add_argument("--depth", type=float, default=0.3)
a.add_argument("--normal", type=float, default=0.05)
a.add_argument("--box", type=float, nargs=4, default=None)
o = a.parse_args()
torch.set_num_threads(3)
torch.manual_seed(1)
rng = np.random.default_rng(1)
chip, home, out = "mps", o.home, o.home / "runs" / o.name
out.mkdir(parents=True, exist_ok=True)
calm = Gentle(25, 10)
cap(torch)
z = np.load(home / "flat" / "cams.npz")
names, K, (wide, high) = [str(n) for n in z["names"]], z["K"], z["size"]
w, h = int(wide) // o.shrink, int(high) // o.shrink
held = set(json.loads((home / "views.json").read_text())["held"])
mid = np.array(json.loads((home / "mid.json").read_text()))
at = -np.einsum("nji,nj->ni", z["R"], z["t"]) + mid


def camera(R, t, f=K[0, 0] / o.shrink, w=w, h=h):
    return Camera(
        torch.tensor(R, dtype=torch.float32), torch.tensor(t, dtype=torch.float32), f, f, w / 2, h / 2, w, h
    ).to(chip)


cams, shots, keep, depth, normal, trust = {}, {}, {}, {}, {}, {}
for i, n in enumerate(names):
    if n not in held and not (home / "prior" / f"{n[:-4]}.npz").exists():
        continue
    if n not in held and o.box and not (o.box[0] < at[i, 0] < o.box[2] and o.box[1] < at[i, 1] < o.box[3]):
        continue
    cams[n] = camera(z["R"][i], z["t"][i])
    shots[n] = torch.from_numpy(np.array(Image.open(home / "flat" / "images" / n).resize((w, h), Image.LANCZOS))).to(
        chip
    )
    keep[n] = torch.from_numpy(
        np.array(Image.open(home / "flat" / "keep" / f"{n[:-4]}.png").resize((w, h), Image.NEAREST))
    ).to(chip)
    if n in held:
        continue
    p = np.load(home / "prior" / f"{n[:-4]}.npz")
    depth[n], normal[n], trust[n] = (torch.from_numpy(p[k]).to(chip) for k in ("depth", "normal", "trust"))
train = [n for n in cams if n not in held]
gain = torch.tensor(
    np.array([z["gain"][names.index(n)] for n in cams]), dtype=torch.float32, device=chip
).requires_grad_()
line = {n: i for i, n in enumerate(cams)}
tune = torch.optim.Adam([gain], lr=2e-3)

rate = {"at": 8e-4, "colour": 2.5e-3, "size": 5e-3, "turn": 1e-3, "solid": 3e-2}


def make(m):
    c = (
        {"params": [m.raw_sh], "lr": rate["colour"], "lr_scale": sh_lr_scale(m.raw_sh)}
        if m.sh_degree
        else {"params": [m.raw_colors], "lr": rate["colour"]}
    )
    return SparseAdam(
        [
            {"params": [m.means], "lr": rate["at"]},
            c,
            {"params": [m.raw_scales], "lr": rate["size"]},
            {"params": [m.raw_quats], "lr": rate["turn"]},
            {"params": [m.raw_opacities], "lr": rate["solid"]},
        ]
    )


first, saved = 1, out / "state.pt"
if saved.exists():
    s = torch.load(saved, map_location="cpu", weights_only=True)
    model = Gaussian2DModel(s["means"], sh_degree=o.bands)
    model._set_rows(s["rows"])
    model = model.to(chip)
    model.active_sh_degree = s["bands"]
    gain.data.copy_(s["gain"].to(chip))
    first, limit = s["step"] + 1, s["limit"]
else:
    s = dict(np.load(home / "start.npz"))
    if len(s["at"]) > o.start:
        odds = np.ones(len(s["at"]))
        if o.box:
            q = s["at"][:, :2] + mid[:2]
            odds = np.where(
                (q[:, 0] > o.box[0] - 25)
                & (q[:, 0] < o.box[2] + 25)
                & (q[:, 1] > o.box[1] - 25)
                & (q[:, 1] < o.box[3] + 25),
                1,
                0.3,
            )
        pick, wider = rng.choice(len(odds), o.start, replace=False, p=odds / odds.sum()), (odds.sum() / o.start) ** 0.5
        s = {k: v[pick] for k, v in s.items()}
        s["size"] = (s["size"] * wider).clip(None, 0.6).astype(np.float32)
    n = torch.from_numpy(s["normal"])
    n = torch.nn.functional.normalize(n, dim=1)
    q = torch.nn.functional.normalize(
        torch.stack([1 + n[:, 2], -n[:, 1], n[:, 0], torch.zeros(len(n))], 1) + 1e-6, dim=1
    )
    size = torch.from_numpy(s["size"])
    model = Gaussian2DModel(
        torch.from_numpy(s["at"]),
        scales=(size * 0.7)[:, None].repeat(1, 2),
        quats=q,
        colors=torch.from_numpy(s["colour"]),
        opacities=torch.full((len(n),), 0.8),
        sh_degree=o.bands,
    ).to(chip)
    model.active_sh_degree, limit = 0, None
state = GaussianTrainingState(model, make)
rng = np.random.default_rng(first)
print(
    len(train),
    "photos to train on,",
    len(cams) - len(train),
    "kept out,",
    state.model.num_points,
    "splats, from step",
    first,
    flush=True,
)


def shot(cam, back):
    x = render_2dgs(state.model, cam, background=back, return_aux=True, abs_grad_accum=state.grad_accum)
    alpha = 1 - x.final_T
    return x, alpha, x.depth / alpha.clamp_min(1e-3)


def full(t, like):
    t = t.permute(2, 0, 1)[None].float() if t.dim() == 3 else t[None, None].float()
    return torch.nn.functional.interpolate(t, like, mode="bilinear", align_corners=False)[0].permute(1, 2, 0)


def store(step):
    m = state.model
    torch.save(
        {
            "means": m.means.detach().cpu(),
            "rows": {k: v.detach().cpu().clone() for k, v in m.raw_rows().items()},
            "bands": m.active_sh_degree,
            "gain": gain.detach().cpu(),
            "step": step,
            "limit": limit,
        },
        out / "state.new",
    )
    if saved.exists():
        saved.replace(out / "state.old")
    (out / "state.new").replace(saved)


def judge(step):
    grey, got, miss = torch.tensor([0.62, 0.72, 0.82], device=chip), [], []
    with torch.no_grad():
        for n in train[:: max(1, len(train) // 16)] + sorted(held & set(cams)):
            x, alpha, _ = shot(cams[n], grey)
            k, real = keep[n] == 1, shots[n].float() / 255
            g = torch.exp(gain[line[n]])
            if n in held:
                solid = k & (alpha > 0.9)
                g = (x.image[solid] * real[solid]).sum(0) / x.image[solid].square().sum(0).clamp_min(1e-6)
            y = (x.image * g).clamp(0, 1)
            e = (y - real)[k].square().mean()
            (miss if n in held else got).append(-10 * torch.log10(e).item())
            save_image(torch.cat([real, y], 1), out / f"{'held' if n in held else 'seen'}_{n[:-4]}.png")
    print(
        f"STEP {step}: training photos {np.mean(got):.1f} dB",
        [round(m, 1) for m in got],
        f"kept out {np.mean(miss):.1f} dB",
        [round(m, 1) for m in miss],
        flush=True,
    )
    return np.mean(got), np.mean(miss)


begun, told, kept = time.time(), [], time.time()
calm.go()
for step in range(first, o.steps + 1):
    part = step / o.steps
    state.optimizer.param_groups[0]["lr"] = rate["at"] * 0.02**part
    n = train[int(rng.integers(len(train)))]
    back = torch.rand(3, device=chip)
    state.optimizer.zero_grad()
    tune.zero_grad()
    x, alpha, far = shot(cams[n], back)
    k, real = keep[n], shots[n].float() / 255
    sky = (k == 2)[..., None]
    lit = x.image * torch.where(sky, torch.ones((), device=chip), torch.exp(gain[line[n]]))
    goal = torch.where(sky, back.expand_as(real), real)
    seen = torch.where((k == 0)[..., None], goal, lit)
    photo = 0.8 * (seen - goal).abs().mean() + 0.1 * (1 - ssim(seen, goal))
    sure = full(trust[n], (h, w))[..., 0] / 255 * (k == 1) * (alpha.detach() > 0.5)
    want = full(depth[n], (h, w))[..., 0].clamp_min(0.3)
    near = (sure * (torch.log(far.clamp_min(0.1)) - torch.log(want)).abs().clamp_max(0.3)).mean()
    face = torch.nn.functional.normalize(full(normal[n], (h, w)), dim=-1)
    flat = (sure * (1 - (x.normal * face).sum(-1) / alpha.detach().clamp_min(1e-3))).mean()
    loss = photo + o.depth * near + o.normal * flat + 0.002 * (gain - z["gain"].mean()).square().mean()
    if step > o.steps // 3:
        loss = loss + 0.02 * normal_consistency_loss(x.normal, x.depth, alpha, cams[n])
    loss.backward()
    show = x.valid > 0.5
    state.optimizer.step(show)
    tune.step()
    state.record_visibility(show)
    if step % 100 == 0:
        told.append(photo.item())
        print(
            f"step {step} photo {photo.item():.4f} depth {near.item():.4f} normal {flat.item():.4f} splats {state.model.num_points} {(time.time() - begun) / (step - first + 1):.3f} s/step",
            flush=True,
        )
    if 300 <= step <= o.steps * 0.6 and step % 200 == 0:
        m, d = densify_and_prune_2dgs(
            state.model,
            state.grad_accum,
            state.grad_count,
            grad_percentile=0.93,
            grad_threshold=limit,
            prune_opacity_thresh=0.03,
            max_points=o.most,
            max_world_size=2.0,
        )
        if limit is None and d.grad_threshold is not None:
            limit = d.grad_threshold
        state.replace_model(m, d.source_index, d.parent_index)
        state.reset_accumulators()
    if step == o.steps // 4:
        state.model.increase_sh_degree()
    if step == 3000 and o.steps > 3000:
        store(step)
        well, blind = judge(step)
        if well < 25 or well >= 28 and blind < 20:
            print("the rule stops this run", flush=True)
            break
    if step % 10 == 0 and time.time() - kept > 120:
        store(step)
        kept = time.time()
    if step % 10 == 0 and (rest := calm.over()):
        torch.mps.synchronize()
        store(step)
        kept = time.time()
        if time.time() - begun > o.minutes * 60:
            print("next turn from step", step + 1, calm.tell(), flush=True)
            sys.exit(3)
        calm.pause(rest)
store(step)
judge(step)
save_ply(state.model, out / "splat.ply", viewer_compatible=True)
with torch.no_grad():
    grey = torch.tensor([0.62, 0.72, 0.82], device=chip)
    for v in json.loads((home / "views.json").read_text())["views"]:
        c, s = np.cos(v["angle"]), np.sin(v["angle"])
        R = np.array([[s, -c, 0], [0, 0, -1], [c, s, 0]])
        p = np.array([v["x"], v["y"], v["z"]]) - mid
        x, alpha, far = shot(camera(R, -R @ p, 360 / np.tan(np.radians(34)), 1280, 720), grey)
        save_image(x.image, out / f"view_{v['view']}.png")
        save_image((x.normal / alpha.clamp_min(1e-3)[..., None]) * 0.5 + 0.5, out / f"normal_{v['view']}.png")
print("done,", calm.tell(), flush=True)
