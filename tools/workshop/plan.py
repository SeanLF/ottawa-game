import sys

import cv2
import numpy as np

z = np.load(sys.argv[1])
c = z["G"].mean(0)
k = 9
im = np.full((1200, 1500, 3), 255, np.uint8)
at = lambda x: tuple(int(v) for v in (750 + (x[0] - c[0]) * k, 600 - (x[1] - c[1]) * k))
for a, b in z["E"]:
    cv2.line(im, at(a), at(b), (60, 60, 60), 2)
for w in z["w"]:
    cv2.circle(im, at(w), 1, (40, 40, 230), -1)
for w in z["f"]:
    cv2.circle(im, at(w), 1, (200, 150, 0), -1)
for a, b in zip(z["C"], z["G"]):
    cv2.circle(im, at(a), 4, (0, 150, 0), -1)
    cv2.circle(im, at(b), 3, (230, 120, 200), -1)
cv2.imwrite(sys.argv[2], im)
