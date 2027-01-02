import pathlib
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

ktx, folk, *only = sys.argv[1:]
folk = pathlib.Path(folk)
PLAIN = {"Male_Adult_08", "horse-2"}
CLEAR = ["--encode", "uastc", "--uastc-quality", "2", "--uastc-rdo", "--uastc-rdo-l", "2", "--zstd", "18"]
SMALL = ["--encode", "basis-lz", "--clevel", "5", "--qlevel", "192"]
AROUND = [(y, x) for y in (-1, 0, 1) for x in (-1, 0, 1) if x or y]


def bled(path):
    a = np.asarray(Image.open(path).convert("RGBA")).astype(np.float32)
    rgb, known = a[..., :3].copy(), a[..., 3] > 100
    for _ in range(24):
        near, count = np.zeros_like(rgb), np.zeros(known.shape, np.float32)
        for step in AROUND:
            there = np.roll(known, step, (0, 1))
            near += np.roll(rgb, step, (0, 1)) * there[..., None]
            count += there
        new = ~known & (count > 0)
        rgb[new] = near[new] / count[new][:, None]
        known |= new
    rgb[~known] = rgb[known].mean(0)
    return Image.fromarray(np.dstack([rgb, a[..., 3]]).round().astype(np.uint8), "RGBA")


before = after = 0
for path in sorted(folk.glob("*.webp")):
    out = path.with_suffix(".ktx2")
    if path.stem.startswith("ride") or path.stem == "me" or (only and path.stem not in only):
        continue
    if out.exists():
        sys.exit(f"{out.name} is there already and the page may read it: choose a new name")
    with tempfile.TemporaryDirectory(dir=pathlib.Path(__file__).parents[3] / ".try") as work:
        flat = pathlib.Path(work) / "sheet.png"
        bled(path).save(flat)
        subprocess.run(
            [
                ktx,
                "create",
                "--format",
                "R8G8B8A8_SRGB",
                "--assign-tf",
                "srgb",
                "--assign-primaries",
                "bt709",
                "--generate-mipmap",
                *(CLEAR if path.stem in PLAIN else SMALL),
                str(flat),
                str(out),
            ],
            check=True,
        )
    before += path.stat().st_size
    after += out.stat().st_size
    print(out.name, f"{path.stat().st_size / 1e3:.0f} KB > {out.stat().st_size / 1e3:.0f} KB", flush=True)
print(f"{before / 1e6:.1f} MB > {after / 1e6:.1f} MB")
