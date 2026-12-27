import sys
from importlib import import_module
from pathlib import Path

import numpy as np
import shapely

source, name, out = sys.argv[1:4]
sys.path.insert(0, source)
import gothic
import mesh

sys.path.insert(0, str(Path(__file__).parent))
from shared import BRIGHT, COURSED, STEP

mesh.BASE[COURSED] = "#ffffff"
wall, lay = gothic.wall, gothic.lay


def cells(region, step):
    x0, y0, x1, y1 = region.bounds
    across, up = (np.linspace(a, b, max(1, round((b - a) / step)) + 1) for a, b in ((x0, x1), (y0, y1)))
    boxes = shapely.box(across[:-1, None], up[None, :-1], across[1:, None], up[None, 1:]).ravel()
    parts = shapely.get_parts(shapely.intersection(boxes[shapely.intersects(boxes, region)], region))
    return parts[(shapely.get_type_id(parts) == 3) & (shapely.area(parts) > 1e-8)]


def plain(made, region, seed=0, palette=None, shade=1.0, slot=mesh.ROUGH, buried=gothic.BURIED, wet=None, **told):
    if slot != mesh.ROUGH:
        return wall(made, region, seed, palette, shade, slot, buried=buried, wet=wet, **{**told, "relief": -np.inf})
    if region.is_empty:
        return made
    palette = palette or gothic.HILL
    share = np.array([*palette.values()])
    own = (np.array([mesh.linear(c) for c in palette]) * share[:, None]).sum(0) / share.sum() * 0.985 / BRIGHT
    a = np.random.default_rng(seed)

    def tone(x, y, _):
        soiled = (
            shade * gothic.stains(x, y, np.random.default_rng(a.bit_generator.seed_seq)) * (wet(x, y) if wet else 1.0)
        )
        return np.clip(own * np.reshape(soiled, (-1, 1)), 0, 1)

    return made.sheet(COURSED, mesh.corners(cells(region, STEP))[0], 0.0, tone)


def level(made, slot, region, sides, whole, out, colour, near, rng):
    return lay(made, slot, region, sides, whole, out * 0, colour, near & False, rng)


stones = gothic.stones
gothic.wall, gothic.lay = plain, level
gothic.stones = lambda made, slot, pieces, out, colour, near: stones(made, slot, pieces, out * 0, colour, near & False)
triangles, size = mesh.write(Path(out), import_module(name).build())
print(f"{name}: {triangles:,} triangles, {size / 1e6:.1f} MB")
