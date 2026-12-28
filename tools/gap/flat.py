import numpy as np
from mesh import NORMAL, PLACE, TINT


def flat(mesh):
    out = {}
    for slot, (v, t) in mesh.flat().items():
        normal = v[:, NORMAL] / np.maximum(np.linalg.norm(v[:, NORMAL], axis=1), 1e-9)[:, None]
        out[slot] = {
            "position": v[:, PLACE].round(4).ravel().tolist(),
            "normal": normal.round(4).ravel().tolist(),
            "color": np.clip(v[:, TINT], 0, 1).round(4).ravel().tolist(),
            "index": t.ravel().tolist(),
        }
    return out
