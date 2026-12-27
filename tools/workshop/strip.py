import glob
import sys

from PIL import Image

out, *dirs = sys.argv[1:]
rows = []
for d in dirs:
    f = sorted(glob.glob(d + "/images/*.jpg"))
    f = [f[int(i * (len(f) - 1) / 3)] for i in range(4)]
    rows.append([Image.open(x).convert("RGB").resize((480, 360)) for x in f])
s = Image.new("RGB", (1920, 360 * len(rows)))
for y, r in enumerate(rows):
    for x, i in enumerate(r):
        s.paste(i, (x * 480, y * 360))
s.save(out)
