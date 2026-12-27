import sys
from pathlib import Path

import numpy as np
from PIL import Image

source, out = sys.argv[1], Path(sys.argv[2])
sys.path.insert(0, source)
import gothic
from departmental import NEPEAN
from mesh import linear

sys.path.insert(0, str(Path(__file__).parent))
from shared import BRIGHT, WIDE

SIZE, FINE, BEVEL, JOINT, SEED = 2048, 2, 0.014, 0.005, 7
rng = np.random.default_rng(SEED)
steps = rng.choice([0.12, 0.15, 0.19, 0.24], 400, p=[0.22, 0.34, 0.28, 0.16])
many = int(np.searchsorted(np.cumsum(steps), WIDE)) // 2 * 2
lines = np.concatenate([[0], np.cumsum(steps[:many])]) * WIDE / steps[:many].sum()
side = SIZE * FINE
colour, slope = np.zeros((side, side, 3), np.float32), np.zeros((side, side, 2), np.float32)
palette, share = np.array([linear(c) for c in NEPEAN]), np.array([*NEPEAN.values()]) / sum(NEPEAN.values())
mean = (palette * share[:, None]).sum(0)
at = (np.arange(side) + 0.5) * WIDE / side

for k in range(0, many, 2):
    blocks = gothic.patchwork(lines[k : k + 3], 0.0, WIDE, (0.2, 0.62), -1.0, rng, 0.34)
    shift = rng.uniform(0, WIDE)
    for left, low, right, high in zip(*blocks, strict=True):
        rows = np.flatnonzero((at >= low) & (at < high))
        first = int(np.ceil((left + shift) * side / WIDE - 0.5))
        cols = np.arange(first, int(np.ceil((right + shift) * side / WIDE - 0.5)))
        x, y = (cols + 0.5) * WIDE / side - shift, at[rows]
        away = np.stack(
            np.broadcast_arrays((x - left)[None], (right - x)[None], (y - low)[:, None], (high - y)[:, None]), -1
        )
        near = np.clip(1 - away / BEVEL, 0, 1)
        rim = near.max(-1)
        block = (
            palette[rng.choice(len(palette), p=share)] / mean * rng.uniform(0.9, 1.07) * (1 + 0.045 * np.sin(k * 2.4))
        )
        shade = np.where(away.min(-1) < JOINT, 0.5, 1 - 0.4 * rim)
        lean = rng.normal(0, 0.05, 2)
        spot = np.ix_(rows, cols % side)
        colour[spot] = block * shade[..., None]
        slope[spot] = np.stack([near[..., 1] - near[..., 0], near[..., 3] - near[..., 2]], -1) * 0.75 + lean

colour *= BRIGHT / colour.mean((0, 1))
print("over white", round(float((colour > 1).mean()), 4), "courses", many)


def small(a):
    return a[::-1].reshape(SIZE, FINE, SIZE, FINE, -1).mean((1, 3))


def screen(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - 0.055)


out.mkdir(parents=True, exist_ok=True)
Image.fromarray((screen(small(colour)) * 255 + 0.5).astype(np.uint8)).save(out / "wall-color.webp", lossless=True)
flat = np.concatenate([small(slope), np.ones((SIZE, SIZE, 1))], -1)
flat /= np.linalg.norm(flat, axis=-1, keepdims=True)
Image.fromarray(((flat * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8)).save(out / "wall-form.webp", lossless=True)
