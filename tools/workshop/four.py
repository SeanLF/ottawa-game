import sys

from PIL import Image

o, *f = sys.argv[1:]
s = Image.new("RGB", (1920, 540 * ((len(f) + 1) // 2)))
for i, n in enumerate(f):
    s.paste(Image.open(n).convert("RGB").resize((960, 540)), (i % 2 * 960, i // 2 * 540))
s.save(o)
