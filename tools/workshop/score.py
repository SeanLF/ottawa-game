import glob
import os
import sys

import numpy as np
from PIL import Image

for a in sys.argv[1:]:
    t, s = a.split(":")
    e = sorted(glob.glob(f"{t}/out-{s}/eval_*/*.png"))
    q = []
    for f in e:
        x = Image.open(f).convert("RGB")
        y = Image.open(f"{t}/{s}/images/{os.path.basename(f)[:-4]}.jpg").convert("RGB").resize(x.size)
        m = np.array(Image.open(f"{t}/{s}/masks/{os.path.basename(f)}").resize(x.size)) > 0
        d = (np.asarray(x, float) - np.asarray(y, float))[m]
        q.append(10 * np.log10(255**2 / np.mean(d**2)))
    print(
        a,
        len(q),
        "unseen views, mean",
        round(float(np.mean(q)), 2),
        "dB, worst",
        round(min(q), 1),
        "best",
        round(max(q), 1),
    )
