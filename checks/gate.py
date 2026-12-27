import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from page import page

PLACES = {
    "street": "x=10&y=8&look=-2.61&dream=0&month=7&hour=13",
    "shops at night": "x=236&y=132&look=-2.61&dream=0&month=1&hour=22",
    "park in solarpunk": "x=60&y=330&look=1.1&dream=1&month=7&hour=13",
    "hill at dusk": "x=-60&y=420&look=1.6&dream=0&month=12&hour=17",
}
FAULTS = ("compiled in a ", "shown before it was ready", "THREE.WebGLProgram", "PAGE ")
bad = 0
for name, query in PLACES.items():
    with page(query, pad=True) as g:
        g.wait_for_timeout(8000)
        g.evaluate("() => { pad.axes = [0, 0, 0.83, 0]; }")
        g.wait_for_timeout(4300)
        g.evaluate("() => { pad.axes = [0, -1, 0, 0]; }")
        g.wait_for_timeout(4000)
        found = sorted({s for s in g.said if s.startswith(FAULTS)})
    print("BAD " if found else "ok  ", name, "passes the gate" if not found else f"{len(found)} faults", flush=True)
    for s in found[:12]:
        print("     ", s)
    bad += bool(found)
sys.exit(1 if bad else 0)
