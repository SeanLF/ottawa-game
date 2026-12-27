import functools
import pathlib
import sys
import time
import types

HERE = pathlib.Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / "da3/repo/src"), str(HERE)]
import numpy as np
import torch

torch.jit.script = getattr(torch.jit, "script", lambda f: f)
from PIL import Image
from safetensors.torch import load_file

for name in ("depth_anything_3.utils.export",):
    sys.modules[name] = types.SimpleNamespace(export=None)
from depth_anything_3.api import DepthAnything3
from gentle import Gentle, cap

torch.set_num_threads(3)
home, device, group = pathlib.Path(sys.argv[1]) / "flat", "mps", 8
net = DepthAnything3("da3-large")
net.load_state_dict(
    {k: v.float() for k, v in load_file(str(HERE.parent / "da3/large.safetensors")).items()}, strict=False
)
net = net.to(device).eval()


def forward(x, e, k, f, g, ray, ref):
    with torch.inference_mode(), torch.autocast("mps", torch.float16):
        return net.model(x, e, k, f, g, ray, ref)


net.model.head.forward = functools.partial(net.model.head.forward, chunk_size=2)
net.forward, calm = forward, Gentle(8, 6)
cap(torch)
calm.go()
z = np.load(home / "cams.npz")
names, R, t, K = z["names"], z["R"], z["t"], z["K"]
E = np.tile(np.eye(4), (len(names), 1, 1))
E[:, :3, :3], E[:, :3, 3] = R, t
at = -np.einsum("nji,nj->ni", R, t)
(home / "depth").mkdir(exist_ok=True)
todo = [
    i for i in np.argsort(np.linalg.norm(at[:, :2], axis=1)) if not (home / "depth" / f"{names[i][:-4]}.npz").exists()
]
while todo:
    first = todo[0]
    near = np.linalg.norm(at - at[first], axis=1) + 6 * (1 - R[:, 2] @ R[first, 2])
    some = sorted(np.argsort(near)[:group])
    start = time.time()
    out = net.inference(
        [Image.open(home / "images" / names[i]).convert("RGB") for i in some],
        E[some].astype(np.float32),
        np.tile(K, (len(some), 1, 1)).astype(np.float32),
        process_res=504,
    )
    for j, i in enumerate(some):
        f = home / "depth" / f"{names[i][:-4]}.npz"
        if i in todo and (near[i] <= np.sort(near[some])[len(some) * 2 // 3] or i == first):
            np.savez_compressed(f, depth=out.depth[j].astype(np.float16), sure=out.conf[j].astype(np.float16))
            todo.remove(i)
    held = torch.mps.driver_allocated_memory()
    torch.mps.empty_cache()
    print(
        len(names) - len(todo),
        "of",
        len(names),
        out.depth.shape,
        round(time.time() - start, 1),
        "s",
        round(held / 2**30, 1),
        "GiB on the chip",
        flush=True,
    )
    if todo and (rest := calm.over()):
        calm.pause(rest)
print("depth done,", calm.tell())
