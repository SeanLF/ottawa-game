import numpy as np

import bridges

for b in bridges.served()["decks"]:
    if b["closed"]:
        r = np.array(b["rings"][0])
        print(b["name"], r[:, :2].mean(0).round(), "top", r[:, 2].max(), "above", b["dry"])
