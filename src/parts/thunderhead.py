"""The shape of Thunderhead (Public City Architecture with Albert McLeod, Shawna Dempsey and Lorri Millan, 2026): a white column, 11 m high, with a cloud cut out of it, after the photos 4476 to 4495 on Wikimedia Commons (CC0). Writes thunderhead.json for make.mjs: points, triangles and the number of the outer ones. usage: uv run --with manifold3d==3.2.1 --with numpy python thunderhead.py"""

import json
import math
import pathlib

import numpy as np
from manifold3d import Manifold, OpType

R, H = 3.85, 11.0


def ball(az, out, z, r):
    a = math.radians(az)
    return [math.cos(a) * out, math.sin(a) * out, z, r]


def lobe(az, across, z, r):
    """A lobe of an opening: a ball that breaks through the wall, across metres to the right of the middle of the opening for somebody in front of it."""
    return ball(az + math.degrees(across / R), R - r * 0.42, z, r * 1.12)


MAIN = [
    (-0.85, 7.0, 1.12),
    (0.25, 6.0, 1.1),
    (1.15, 5.1, 1.05),
    (1.45, 3.9, 0.9),
    (1.35, 2.7, 0.95),
    (1.5, 1.3, 1.0),
    (-1.5, 5.4, 1.0),
    (-1.95, 4.0, 0.95),
    (-1.8, 2.7, 0.9),
    (-1.75, 1.2, 1.0),
    (0, 4.4, 1.3),
    (0, 2.8, 1.4),
    (0, 1.0, 1.5),
]
RIGHT = [
    (0, 4.9, 0.9),
    (-0.55, 3.9, 0.8),
    (0.5, 3.7, 0.75),
    (-0.5, 2.6, 0.85),
    (0.55, 2.4, 0.8),
    (-0.45, 1.1, 0.95),
    (0.5, 1.0, 0.9),
]
LEFT = [(0, 3.3, 0.85), (-0.5, 2.4, 0.8), (0.5, 2.3, 0.75), (-0.45, 1.1, 0.9), (0.5, 1.0, 0.9)]
FACES = [(238, MAIN), (118, RIGHT), (358, LEFT)]
INSIDE = [(0, 0, 1.2, 2.5), (0, 0, 3.4, 2.4), (0, 0, 5.6, 2.2), (0, 0, 7.3, 1.6)] + [
    (a + 20 * k, 1.75, 1.3 + 1.55 * k, 1.72 - 0.1 * k) for k in range(5) for a in range(0, 360, 60)
]


def balls(inside):
    return [ball(*b) for b in inside] + [lobe(az, u, z, r) for az, l in FACES for u, z, r in l]


def cloud(n, inside):
    return Manifold.batch_boolean([Manifold.sphere(b[3], n).translate(b[:3]) for b in balls(inside)], OpType.Add)


def shape(n, sides, inside):
    column = Manifold.cylinder(H, R, R, sides)
    cut = (column - cloud(n, inside)).simplify(0.02 if n > 10 else 0.16)
    m = cut.to_mesh()
    p = np.array(m.vert_properties)[:, :3]
    t = np.array(m.tri_verts)
    q = p[t]
    q.mean(1)
    flat = np.abs(np.hypot(q[..., 0], q[..., 1]) - R).max(1) < 0.06
    top = (q[..., 2] > H - 0.01).all(1)
    foot = (q[..., 2] < 0.01).all(1)
    keep = ~foot
    order = np.argsort(~(flat | top)[keep], kind="stable")
    t = t[keep][order]
    white = int((flat | top)[keep].sum())
    b = np.array(balls(inside))
    far = np.abs(np.linalg.norm(p[t[white:]][:, :, None] - b[None, None, :, :3], axis=3) - b[None, None, :, 3]).max(1)
    return {
        "at": np.round(p, 3).ravel().tolist(),
        "index": t.ravel().tolist(),
        "white": white,
        "balls": np.round(b, 3).tolist(),
        "of": far.argmin(1).tolist(),
    }


if __name__ == "__main__":
    out = {"near": shape(20, 72, INSIDE), "far": shape(4, 18, INSIDE[:3])}
    pathlib.Path(__file__).with_name("thunderhead.json").write_text(json.dumps(out, separators=(",", ":")))
    print({k: (len(v["index"]) // 3, v["white"], len(v["at"]) // 3) for k, v in out.items()})
