import glob
import os
import sys

from PIL import Image

t, it, out = sys.argv[1:4]
pick = [int(x) for x in sys.argv[4:]] or [0, 2, 4, 6]
f = sorted(glob.glob(f"{t}/out/eval_{it}/*.png"))
f = [f[i] for i in pick if i < len(f)]
W = 640
first = Image.open(f[0])
H = int(W * first.height / first.width)
s = Image.new("RGB", (W * len(f), 2 * H))
for i, x in enumerate(f):
    n = os.path.basename(x)[:-4]
    s.paste(Image.open(f"{t}/flat/images/{n}.jpg").convert("RGB").resize((W, H)), (i * W, 0))
    s.paste(Image.open(x).convert("RGB").resize((W, H)), (i * W, H))
s.save(out)
print(len(glob.glob(f"{t}/out/eval_{it}/*.png")), s.size)
