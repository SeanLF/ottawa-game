import sys
from PIL import Image

o = sys.argv[1]
im = [Image.open(f"s3-{f}.png").convert("RGB") for f in sys.argv[2:]]
w = 1000
im = [i.resize((w, int(i.height * w / i.width))) for i in im]
H = im[0].height
s = Image.new("RGB", (w * 2, H * ((len(im) + 1) // 2)))
for k, i in enumerate(im):
    s.paste(i, (w * (k % 2), H * (k // 2)))
s.save(o)
