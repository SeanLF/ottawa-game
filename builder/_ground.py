import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from land import CHUNK, PAD, heights

x0, y0, x1, y1 = [float(v) for v in sys.argv[1:5]]
n = int(max(abs(x1 - x0), abs(y1 - y0)) // 4) + 1
for k in range(n):
    t = k / max(1, n - 1)
    x = x0 + (x1 - x0) * t
    y = y0 + (y1 - y0) * t
    a, b = int(x // CHUNK), int(y // CHUNK)
    h = heights(a, b)
    print(k * 4, round(x), round(y), [type(h)] if k == 0 else "", end=" ")
    g = h[0] if isinstance(h, tuple) else h["g"]
    s = h[1] if isinstance(h, tuple) else h["s"]
    i = int(y - b * CHUNK) + PAD
    j = int(x - a * CHUNK) + PAD
    print(round(float(g[i, j]), 2), round(float(s[i, j]), 2))
