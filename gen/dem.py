import math, io, concurrent.futures as cf, urllib.request, numpy as np
from PIL import Image

Z = 11
n = 2**Z
tx = lambda lo: (lo + 180) / 360 * n
ty = lambda la: (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n
x0, x1 = int(tx(-76.36)), int(tx(-75.55))
y0, y1 = int(ty(45.74)), int(ty(45.38))


def g(t):
    x, y = t
    r = urllib.request.Request(
        f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png",
        headers={"User-Agent": "map-sketch/1.0"},
    )
    a = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(r, timeout=25).read())).convert("RGB"), float)
    return t, a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


M = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256))
with cf.ThreadPoolExecutor(8) as p:
    for (x, y), a in p.map(g, [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]):
        M[(y - y0) * 256 : (y - y0 + 1) * 256, (x - x0) * 256 : (x - x0 + 1) * 256] = a
np.savez("dem/dem.npz", M=M, x0=x0, y0=y0)
print(M.shape, M.min(), np.percentile(M, [5, 50, 95, 99.9]), M.max())
