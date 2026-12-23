"""Painted skins: which part of a texture is top, trousers or hair, so the page can dye each one."""

import numpy as np
from PIL import Image
from scipy import ndimage

DYE = 0.35


def to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def oklab(rgb):
    cone = np.array([[0.41222, 0.53633, 0.05145], [0.2119, 0.6807, 0.1074], [0.0883, 0.28172, 0.62998]])
    lab = np.array([[0.21045, 0.79362, -0.00407], [1.978, -2.42859, 0.45059], [0.0259, 0.78277, -0.80868]])
    return np.cbrt(to_linear(rgb) @ cone.T) @ lab.T


def painted(rgb, radius):
    """Kuwahara filter: every pixel takes the mean of its calmest corner, which reads as brush strokes."""
    size = radius + 1
    mean = ndimage.uniform_filter(rgb, (size, size, 0), mode="nearest")
    square = ndimage.uniform_filter(rgb**2, (size, size, 0), mode="nearest")
    spread = (square - mean**2).sum(-1)
    half = radius // 2 + radius % 2
    shifts = [(a * half, b * half) for a in (-1, 1) for b in (-1, 1)]
    means = np.stack([np.roll(mean, s, (0, 1)) for s in shifts])
    calm = np.stack([np.roll(spread, s, (0, 1)) for s in shifts])
    weight = 1 / (1e-6 + np.maximum(calm, 0)) ** 2
    return (means * weight[..., None]).sum(0) / weight.sum(0)[..., None]


def picture(path, size, brush=0):
    with Image.open(path) as image:
        has_alpha = image.mode == "RGBA"
        pixels = np.asarray(image.resize((size * 2, size * 2), Image.BOX), float) / 255
    colour = pixels[..., :3]
    if brush:
        colour = painted(colour, brush)

    def small(a):
        return a.reshape(size, 2, size, 2, -1).mean((1, 3))

    alpha = small(pixels[..., 3:])[..., 0] if has_alpha else np.ones((size, size))
    return small(colour), alpha


def raster(uv, values, size):
    out = np.zeros((size, size, values.shape[2]))
    hit = np.zeros((size, size), bool)
    for corner, value in zip(uv * size, values, strict=True):
        x0, y0 = np.clip(np.floor(corner.min(0)).astype(int), 0, size)
        x1, y1 = np.clip(np.ceil(corner.max(0)).astype(int), 0, size)
        (ax, ay), (bx, by), (cx, cy) = corner
        area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if x1 <= x0 or y1 <= y0 or abs(area) < 1e-9:
            continue
        x, y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / area
        v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / area
        inside = (u > -0.03) & (v > -0.03) & (u + v < 1.03)
        mixed = u[..., None] * value[0] + v[..., None] * value[1] + (1 - u - v)[..., None] * value[2]
        out[y0:y1, x0:x1][inside] = mixed[inside]
        hit[y0:y1, x0:x1] |= inside
    return out, hit


def islands(triangles, uv):
    keys = np.concatenate([triangles[..., None], np.round(uv * 8192)], 2).reshape(-1, 3)
    _, corner = np.unique(keys, axis=0, return_inverse=True)
    corner = corner.reshape(-1, 3)
    parent = np.arange(corner.max() + 1)

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for a, b, c in corner:
        parent[root(a)] = root(b)
        parent[root(b)] = root(c)
    _, island = np.unique([root(i) for i in corner[:, 0]], return_inverse=True)
    return island


def bleed(rgb, hit):
    index = ndimage.distance_transform_edt(~hit, return_distances=False, return_indices=True)
    return rgb[tuple(index)]


def soft(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def cut(along, colour, share=0.06):
    """Where a sleeve or a trouser leg ends: the place that best splits a limb into two colours."""
    order = np.argsort(along)
    s, c = along[order], colour[order]
    n = len(s)
    total, square = np.cumsum(c, 0), np.cumsum((c**2).sum(1))
    k = np.arange(1, n)
    left = square[:-1] - (total[:-1] ** 2).sum(1) / k
    right = square[-1] - square[:-1] - ((total[-1] - total[:-1]) ** 2).sum(1) / (n - k)
    cost = (left + right)[int(n * share) : int(n * (1 - share))]
    return s[int(n * share) + int(np.argmin(cost))]


def dye(rgb, share, most=2.2):
    """Cloth as shades of grey around `DYE`, so that a dye multiplied in gives the folds back."""
    if share.sum() < 20:
        return rgb
    light = to_linear(rgb)
    mean = (light * share[..., None]).sum((0, 1)) / share.sum()
    grey = light @ [0.2126, 0.7152, 0.0722]
    shade = np.minimum(grey / max(mean @ [0.2126, 0.7152, 0.0722], 0.004), most) * DYE
    return rgb * (1 - share[..., None]) + to_srgb(shade[..., None]) * share[..., None]
