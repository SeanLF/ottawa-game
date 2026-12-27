import os
import sys

os.environ.setdefault("PAGE", "http://127.0.0.1:8326")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from page import page

WATCH = """() => { window.met = [];
setInterval(() => { for (const b of lab.tiles.values()) if (!met.some((r) => r.deref() === b)) met.push(new WeakRef(b)); }, 250);
window.go = (to, ms) => { const x = lab.me.x, t = performance.now(); const k = () => { const q = Math.min(1, (performance.now() - t) / ms); lab.me.x = x + (to - x) * q; if (q < 1) requestAnimationFrame(k); }; k(); }; }"""
COUNT = "() => ({ ever: met.length, alive: met.filter((r) => r.deref()).length, standing: lab.tiles.size })"
with page("still&dream=0&month=7&hour=15&x=10&y=8&look=0.8", tiles=90) as g:
    dev = g.context.new_cdp_session(g)
    dev.send("HeapProfiler.enable")
    g.evaluate(WATCH)
    for to in (1010, 10):
        g.evaluate("to => go(to, 9000)", to)
        g.wait_for_timeout(15000)
    for _ in range(2):
        dev.send("HeapProfiler.collectGarbage")
        g.wait_for_timeout(400)
    n = g.evaluate(COUNT)
gone, kept = n["ever"] - n["standing"], n["alive"] - n["standing"]
print(n, "left behind", gone, "still in memory", kept)
if gone < 40:
    sys.exit("the walk left too few blocks behind to judge")
if kept > 5:
    sys.exit(f"{kept} blocks he left are still in memory")
print("good")
