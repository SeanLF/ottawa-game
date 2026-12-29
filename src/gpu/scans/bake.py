import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

RAW, OUT, SIDE, EVEN, WHITE, PEAK = Path(sys.argv[1]), Path(__file__).parent, 1024, 40, 0.42, 6.0
SETS = {
    "brick": "market/red_bricks_04",
    "ashlar": "market/stone_wall_05",
    "rubble": "market/stone_brick_wall_001",
    "render": "market/painted_plaster_wall",
    "boards": "market/weathered_plank_siding",
    "slate": "market/roof_slates_03",
    "asphalt": "market/clean_asphalt",
    "tar": "market/asphalt_pit_lane",
    "flags": "paving/rock_tile_floor",
    "cobbles": "paving/cobblestone_floor_08",
    "fans": "paving/floor_pattern_02",
    "herringbone": "paving/herringbone_brick_03",
}
SKIES = {"noon": "market/kloofendal_48d_partly_cloudy_puresky", "evening": "market/qwantani_late_afternoon_puresky"}


def linear(v):
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)


def coded(v):
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * np.maximum(v, 0) ** (1 / 2.4) - 0.055)


def read(path, mode="RGB"):
    return np.asarray(Image.open(path).convert(mode).resize((SIDE, SIDE), Image.LANCZOS), np.float32) / 255


def spread(a, sigma):
    f = np.fft.fftfreq(SIDE)
    keep = np.exp(-2 * (np.pi * sigma) ** 2 * (f[:, None] ** 2 + f[None, :] ** 2))
    return np.stack([np.fft.ifft2(np.fft.fft2(a[..., c]) * keep).real for c in range(a.shape[2])], 2)


def save(a, name, quality):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(
        OUT / f"{name}.webp", quality=quality, method=6
    )


def skin(name, folder):
    at = RAW / folder
    colour = linear(read(at / "diff.jpg"))
    flat = colour * (colour.mean((0, 1)) / np.maximum(spread(colour, SIDE / 9), 0.004)) ** 0.8
    mean = flat.mean((0, 1))
    save(coded(flat / mean.mean() * WHITE), f"{name}-c", 82)
    normal = read(at / "nor_gl.jpg")
    save(normal, f"{name}-n", 86)
    if (at / "arm.jpg").exists():
        arm = read(at / "arm.jpg")
        dark, rough = arm[..., 0], arm[..., 1]
    else:
        dark, rough = read(at / "ao.jpg", "L"), read(at / "rough.jpg", "L")
    high = read(at / "disp.jpg", "L")
    high = (high - high.min()) / max(1e-3, np.ptp(high))
    save(np.stack([dark, rough, high], 2), f"{name}-s", 82)
    return [round(float(v), 4) for v in np.clip(flat / mean.mean() * WHITE, 0, 1).mean((0, 1))]


def rgbe(path):
    raw = path.read_bytes()
    head = re.search(rb"\n\n-Y (\d+) \+X (\d+)\n", raw)
    high, wide, at = int(head[1]), int(head[2]), head.end()
    out = np.zeros((high, 4, wide), np.uint8)
    for y in range(high):
        at += 4
        for c in range(4):
            x = 0
            while x < wide:
                n = raw[at]
                if n > 128:
                    out[y, c, x : x + n - 128] = raw[at + 1]
                    x, at = x + n - 128, at + 2
                else:
                    out[y, c, x : x + n] = np.frombuffer(raw, np.uint8, n, at + 1)
                    x, at = x + n, at + 1 + n
    m = out.transpose(0, 2, 1).astype(np.float32)
    return m[..., :3] * np.ldexp(1.0, m[..., 3:].astype(int) - 136)


def sky(name, folder):
    v = rgbe(RAW / folder / "sky.hdr")
    high, wide = v.shape[:2]
    up = (0.5 - (np.arange(high) + 0.5) / high) * np.pi
    light = v @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    y, x = np.unravel_index(light.argmax(), light.shape)
    solid = (np.pi / high) * (2 * np.pi / wide) * np.cos(up)[:, None, None]
    sun = np.where((light > PEAK)[..., None], v, 0)
    rest = np.where((light > PEAK)[..., None], v * (PEAK / np.maximum(light, 1e-6))[..., None], v)
    told = {
        "turn": round(float((x + 0.5) / wide), 5),
        "up": round(float(np.degrees(up[y])), 2),
        "sun": [round(float(c), 3) for c in (sun * solid).sum((0, 1))],
        "sky": [round(float(c), 4) for c in (rest * solid * np.maximum(np.sin(up), 0)[:, None, None]).sum((0, 1))],
    }
    top = rest[: high // 2 + high // 64]
    save(coded(top / (1 + top)), f"sky-{name}", 88)
    return told | {"share": top.shape[0] / high}


if __name__ == "__main__":
    told = {"skins": {k: skin(k, v) for k, v in SETS.items()}, "skies": {k: sky(k, v) for k, v in SKIES.items()}}
    (OUT / "told.json").write_text(json.dumps(told, indent=2) + "\n")
    print(json.dumps(told))
