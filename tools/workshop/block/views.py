import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / "builder"))
import numpy as np
import shapely
from scipy.ndimage import map_coordinates

from land import heights, world

home = pathlib.Path(sys.argv[1])
core = [float(v) for v in sys.argv[2:6]]
z = np.load(home / "walk.npz")
names, at, look = z["names"], z["at"], z["look"]
order = np.argsort([float(n[:-4]) for n in names])
names, at, look = names[order], at[order], look[order]
houses = shapely.union_all(
    [e[1] for e in world()[0] if e[1].intersects(shapely.box(core[0] - 60, core[1] - 60, core[2] + 60, core[3] + 60))]
)


def floor(x, y):
    g = heights(int(x // 512), int(y // 512))[0]
    return float(map_coordinates(g, [[y % 512 + 23.5], [x % 512 + 23.5]], order=1)[0])


rng, found = np.random.default_rng(7), []
for x in np.arange(core[0], core[2], 0.5):
    for y in np.arange(core[1], core[3], 0.5):
        far = np.linalg.norm(at[:, :2] - (x, y), axis=1)
        if 1.5 <= far.min() <= 3.5 and houses.distance(shapely.Point(x, y)) > 1.2:
            found.append((x, y, int(far.argmin()), float(far.min())))
picked, rule = [], 9.0
spots = np.array([f[:2] for f in found])
start = int(rng.integers(len(spots)))
while len(picked) < 8:
    far = (
        np.min([np.linalg.norm(spots - spots[p], axis=1) for p in picked], 0)
        if picked
        else -np.linalg.norm(spots - spots[start], axis=1)
    )
    picked.append(int(far.argmax()))
rows = []
for n, p in enumerate(picked):
    x, y, near, far = found[p]
    turn = np.radians(12 if n % 2 else -12)
    d = look[near]
    a = np.arctan2(d[1], d[0]) + turn
    rows.append(
        {
            "view": n + 1,
            "x": round(x, 2),
            "y": round(y, 2),
            "z": round(floor(x, y) + 1.65, 2),
            "angle": round(float(a), 4),
            "beside": round(far, 2),
            "nearest": str(names[near]),
        }
    )
held = sorted({r["nearest"] for r in rows})
(home / "views.json").write_text(json.dumps({"views": rows, "held": held}, indent=1))
for r in rows:
    print(r)
print("kept out of the training:", held)
