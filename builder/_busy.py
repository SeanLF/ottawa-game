import json

import numpy as np

import walks

W = json.loads(walks.walks()[0])
for name, x, y in (
    ("Sparks St", -60, 150),
    ("Market", 560, 720),
    ("Victoria Island", -1050, 330),
    ("Hill lawn", -180, 430),
    ("Elgin", 250, 250),
    ("Metcalfe", -9, 178),
    ("river path", -500, 700),
):
    t = 0
    for w in W:
        if w[0] > 1:
            continue
        p = np.array(w[4:]).reshape(-1, 2)
        d = np.hypot(p[:, 0] - x, p[:, 1] - y).min()
        if d < 150:
            t += min(150, np.hypot(*np.diff(p, axis=0).T).sum()) * min(7, 0.25 + w[3] * 0.16) / 100
    print(name, round(t))
