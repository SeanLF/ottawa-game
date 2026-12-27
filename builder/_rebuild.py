import sys
import time
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import shapely


def one(c):
    import land
    import tile

    t = time.time()
    (land.HERE / f"cache/t33_{c[0]}_{c[1]}.json").unlink(missing_ok=True)
    try:
        tile.build(*c)
        return c, round(time.time() - t, 1), None
    except Exception:
        import traceback

        return c, 0, traceback.format_exc()[-700:]


if __name__ == "__main__":
    import water

    far = float(sys.argv[1]) if len(sys.argv) > 1 else 900
    cx, cy = (float(v) for v in sys.argv[2:4]) if len(sys.argv) > 3 else (150, 450)
    todo = [
        (i, j)
        for i in range(-17, 17)
        for j in range(-17, 18)
        if np.hypot((i + 0.5) * 128 - cx, (j + 0.5) * 128 - cy) < far
        and water.near(shapely.box(i * 128, j * 128, (i + 1) * 128, (j + 1) * 128).buffer(24))
    ]
    todo.sort(key=lambda c: np.hypot((c[0] + 0.5) * 128 - cx, (c[1] + 0.5) * 128 - cy))
    t = time.time()
    with ProcessPoolExecutor(3) as p:
        for c, s, e in p.map(one, todo):
            if e:
                print(c, e, flush=True)
    print(len(todo), "blocks", round(time.time() - t), "s")
