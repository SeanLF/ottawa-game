import contextlib
import fcntl
import json
import math
import os
import pathlib
import random
import signal
import sys
import urllib.request

from playwright.sync_api import sync_playwright

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
BANK = str(WORKSHOP / "bank") + "/"
SHELL = str(
    pathlib.Path.home()
    / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
)
BASE = os.environ.get("PAGE", "http://127.0.0.1:8337")
LIMIT = 25
NAMES = ["mackenzie", "rideau", "colonel", "east", "daly", "west"]


def doors():
    with urllib.request.urlopen(BASE + "/indoor", timeout=20) as r:
        plan = json.load(r)
    return {n: (d["at"], d["out"], -1 if n == "daly" else 1) for n, d in zip(NAMES, plan["doors"], strict=True)}


DOORS = doors()
WALK = """async ({ path, speed }) => {
  const me = lab.me, frames = [], near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let k = 1, stuck = 0, was = [me.x, me.y];
  me.look = Math.atan2(path[1][1] - me.y, path[1][0] - me.x);
  dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", key: "w" }));
  await new Promise((done) => {
    let last = performance.now();
    const step = (now) => {
      const at = [me.x, me.y];
      frames.push([now - last, me.x, me.y, me.indoors ?? -1, lab.renderer.info.render.triangles, now, document.body.dataset.hall ? 2 : document.body.dataset.hallFrom ? 1 : 0]);
      last = now;
      if (near(at, path[k]) < 1.1) k += 1;
      stuck = near(at, was) < 0.004 ? stuck + 1 : 0;
      was = at;
      if (k >= path.length || stuck > 240 || frames.length > 6000) { dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW", key: "w" })); done(); return; }
      const goal = Math.atan2(path[k][1] - me.y, path[k][0] - me.x), left = Math.atan2(Math.sin(goal - me.look), Math.cos(goal - me.look));
      me.look += Math.max(-0.05, Math.min(0.05, left));
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  return { frames, reached: k, of: path.length, slow: window.slowParts ?? [] };
}"""
PARTS = "navigator.sendBeacon = (to, body) => { (window.slowParts ??= []).push(...(JSON.parse(body).slow ?? [])); return true; };"
COLD = """const make = WebGL2RenderingContext.prototype.shaderSource; WebGL2RenderingContext.prototype.shaderSource = function (s, text) { return make.call(this, s, text.replace("#define EPSILON 1e-6", "#define EPSILON %.6fe-6").replace("#define PI 3.141592653589793", "#define PI %.7f")); };"""
TURN = 90


@contextlib.contextmanager
def slot():
    with open(BANK + "browser.lock", "w") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        signal.alarm(TURN)
        try:
            yield
        finally:
            signal.alarm(0)


def route(name, side=55, deep=30):
    (x, y), (ox, oy), way = DOORS[name]
    tx, ty = oy * way, -ox * way
    at = lambda out, along: [x + ox * out + tx * along, y + oy * out + ty * along]
    return [at(6, side), at(6, 3), at(4, 0), at(-3, 0), at(-deep, 0)]


def far(name, f):
    (x, y), (ox, oy), _ = DOORS[name]
    return (f[1] - x) * ox + (f[2] - y) * oy, math.hypot(f[1] - x, f[2] - y)


def walk(p, name, dream, cold, month=12, hour=13):
    long = "long" in sys.argv
    path = route(name, 185) if long else route(name)
    b = p.chromium.launch(
        headless=True, executable_path=SHELL, args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
    )
    g = b.new_page(viewport={"width": 1440, "height": 810})
    said = []
    g.add_init_script(PARTS)
    if cold:
        g.add_init_script(COLD % (1 + random.random(), math.pi + random.random() * 2e-5))
    g.on(
        "console",
        lambda m: (
            said.append(m.text[:200])
            if m.type in ("error", "warning")
            and "GPU stall" not in m.text
            and "HTML" not in m.text
            and "cannot contain" not in m.text
            else None
        ),
    )
    g.on("pageerror", lambda e: said.append("PAGE " + str(e)[:300]))
    (sx, sy), (nx, ny) = path[0], path[1]
    g.goto(
        f"{BASE}/?still&dream={dream}&month={month}&hour={hour}&x={sx}&y={sy}&look={math.atan2(ny - sy, nx - sx):.3f}&lift=0&tilt=0",
        wait_until="domcontentloaded",
    )
    g.wait_for_function("window.lab && lab.tiles.size > 60", timeout=60000)
    g.wait_for_timeout(9000)
    ready = g.evaluate(
        "[document.body.dataset.hallFrom, document.body.dataset.hall, document.body.dataset.hallFull, Math.round(performance.now())].join(' ')"
    )
    said.append("hall asked, open, full, walk starts (ms): " + ready)
    runs = [("in", g.evaluate(WALK, {"path": path, "speed": 5}))]
    g.wait_for_timeout(1500)
    runs.append(("out", g.evaluate(WALK, {"path": [path[-1], path[-2], path[-3], path[1], path[0]], "speed": 5})))
    g.wait_for_timeout(5500)
    parts = g.evaluate("window.slowParts ?? []")
    b.close()
    return runs, said, parts


if __name__ == "__main__":
    names = [a for a in sys.argv[1:] if a in DOORS] or ["rideau"]
    dreams = [int(a) for a in sys.argv[1:] if a in "01"] or [0, 1]
    bad = 0
    with sync_playwright() as p:
        for name in names:
            for dream in dreams:
                with slot():
                    runs, said, parts = walk(p, name, dream, "warm" not in sys.argv)
                for way, r in runs:
                    fs = r["frames"][3:]
                    ms = sorted(f[0] for f in fs)
                    slow = [f for f in fs if f[0] > LIMIT]
                    bad += len(slow) + (r["reached"] < r["of"])
                    print(
                        f"{name} {'solarpunk' if dream else 'today'} {way}: {len(fs)} frames, middle {ms[len(ms) // 2]:.1f}, 99% {ms[int(len(ms) * 0.99)]:.1f}, worst {ms[-1]:.0f} ms, over {LIMIT}: {len(slow)}, reached {r['reached']} of {r['of']}, load {os.getloadavg()[0]:.1f}",
                        flush=True,
                    )
                    if r["reached"] < r["of"]:
                        print(
                            f"   stopped at {fs[-1][1]:.1f},{fs[-1][2]:.1f} indoors {fs[-1][3]}, {far(name, fs[-1])[0]:+.1f} m from the door plane",
                            flush=True,
                        )
                    for f in sorted(slow, reverse=True)[:8]:
                        why = min(parts, key=lambda q: abs(q["at"] - f[5]), default=None)
                        print(
                            f"   {f[0]:.0f} ms at {f[1]:.0f},{f[2]:.0f} indoors {f[3]}, {far(name, f)[1]:.0f} m from the door, hall {('not asked', 'closed', 'open')[f[6]]}, longest parts: {why['most'] if why and abs(why['at'] - f[5]) < 60 else 'unknown'}"
                        )
                for s in list(dict.fromkeys(said))[:6]:
                    print("   !", s)
    sys.exit(1 if bad else 0)
