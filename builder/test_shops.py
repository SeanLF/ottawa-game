"""The rules that put names on walls: python -m pytest is not needed, run it as a script."""

import numpy as np
from shops import numbered, ordered, rising, tidy

assert (
    numbered("329 Bank St")[0] == 329
    and numbered("Unit 2, 329 Bank St")[0] == 329
    and numbered("55 Byward Market Square #4")[0] == 55
    and numbered("Albert Street / Slater Street")[0] is None
)
bank = [(0.0, -10.0 * k, 300 + 2 * k) for k in range(12)]
assert rising((0, 0), (0, -1), bank) == 1 and rising((0, 0), (0, 1), bank) == -1 and rising((0, 0), (1, 0), bank) == 0
names = [
    (2.0, "Wicked Wanda's", "", 1, 327),
    (5.0, "Burgers n' Fries Forever", "", 1, 329),
    (9.0, "Barrymore's", "", 1, 323),
]
assert [v[1][:3] for v in ordered(names, 1)] == ["Bar", "Wic", "Bur"] and [v[0] for v in ordered(names, 1)] == [
    2.0,
    5.0,
    9.0,
]
assert [v[1] for v in ordered([*names, (6.0, "No number", "", 1, None)], -1)][2] == "No number"
assert (
    tidy("/a va de soi") == "Ça va de soi"
    and tidy("Shakey's Homestyle Cuisine & Delicatessen") == "Shakey's Homestyle Cuisine"
)
print("names on walls: all rules hold")
