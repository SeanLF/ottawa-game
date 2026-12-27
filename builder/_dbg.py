import re

src = open("tile.py").read()
a = src.index("    mine=[(o,p,t) for o,p,t in near if")
body = (
    src[:a].replace("if f.exists(): return f.read_bytes()", "pass")
    + "    return dict(g2=g2,g3=g3,pond=pond,wetdeck=wetdeck,lev2=lev2,x0=x0,y0=y0,M=M,path=path)\n"
)
ns = {}
exec(compile(body, "tile_dbg", "exec"), ns)
import numpy as np

d = ns["build"](1, 3)
print("M", d["M"], "x0", d["x0"], d["y0"])
print(" x,y = along a line across the canal")
for k in range(-16, 40, 2):
    x, y = 140 + k * 0.62, 436 + k * 0.78
    r, c = int(y - d["y0"]), int(x - d["x0"])
    print(
        round(x),
        round(y),
        "pond",
        int(d["pond"][r, c]),
        "deck",
        int(d["wetdeck"][r, c]),
        "path",
        int(d["path"][r, c]),
        "dtm",
        d["g2"][r, c].round(1),
        "g3",
        d["g3"][r, c].round(1),
        "lev",
        d["lev2"][r, c].round(1),
    )
