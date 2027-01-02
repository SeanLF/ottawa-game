import fcntl
import json
import os
import pathlib
import sys

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
L = open(WORKSHOP / "bank/browser-3.lock", "w")
fcntl.flock(L, fcntl.LOCK_EX)
from playwright.sync_api import sync_playwright

JS = """async (tune) => {
  const { live } = await import('/src/interface/app/tuning-tables.ts'), P = await import('/src/place/street/furniture/traffic-light-phases.ts'), { wheels, stuff, renderer } = lab, rules = live.traffic.lights;
  if (tune) Object.assign(rules, tune);
  await new Promise((r) => setTimeout(r, 500));
  const net = wheels.net, near = net.lights.map((l, k) => [Math.hypot(l[0] - lab.me.x, l[1] - lab.me.y), k]).sort((a, b) => a[0] - b[0]).slice(0, 12).map((q) => q[1]), seen = {}, wrong = [], sheet = (name) => renderer.properties.get([...stuff.beds.values()].find((b) => b.mesh.name === name)?.mesh.material)?.uniforms;
  for (const k of near) for (const way of [0, 1]) { const a = net.lights[k][3] + way * Math.PI / 2, cars = wheels.lights.green(k, Math.cos(a), Math.sin(a)), lamp = P.lamp(k, way, P.beat.value); seen[lamp] = (seen[lamp] ?? 0) + 1; if (cars !== (lamp === 'green')) wrong.push([k, way, cars, lamp]); }
  const want = [rules.main, rules.cross, rules.clear, Math.min(rules.amber, rules.clear)], heads = Array.from(sheet('signal_head-near').uTurns.value), glow = Array.from(sheet('flare-far').uTurns.value);
  return { want, heads, glow, same: String(want) === String(heads) && String(want) === String(glow), beat: P.beat.value, shaderBeat: sheet('signal_head-near').uBeat.value, seen, wrong };
}"""
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True,
        executable_path=str(
            pathlib.Path.home()
            / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
        ),
        args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
    )
    g = b.new_page(viewport={"width": 1280, "height": 720})
    errs = []
    g.on(
        "console",
        lambda m: (
            errs.append(m.text[:300])
            if m.type in ("error", "warning") and "GPU stall" not in m.text and "favicon" not in m.text
            else None
        ),
    )
    g.on("pageerror", lambda e: errs.append("PAGE " + str(e)[:300]))
    g.goto(
        "http://127.0.0.1:8336/?still&dream=0&month=7&hour=13&x=391&y=-500&look=2.1&lift=0&tilt=0.1",
        wait_until="domcontentloaded",
    )
    g.wait_for_function("window.lab && lab.wheels && lab.stuff && lab.tiles.size>40", timeout=40000)
    g.wait_for_timeout(2500)
    bad = 0
    seen = {}
    for tune in (None, {"main": 60, "cross": 8}, {"main": 8, "cross": 60, "clear": 2}):
        for _ in range(8):
            r = g.evaluate(JS, tune)
            bad += len(r["wrong"]) + (not r["same"]) + (abs(r["beat"] - r["shaderBeat"]) > 1e-6)
            for k, v in r["seen"].items():
                seen[k] = seen.get(k, 0) + v
            g.wait_for_timeout(1200)
        print(json.dumps(r))
        g.screenshot(path=str(WORKSHOP / f"bank/furn_tune{0 if not tune else tune['main']}.png"))
    print("faults:", bad, "lamps seen:", seen)
    [print("!", e) for e in sorted(set(errs))[:4]]
    b.close()
    sys.exit(bad > 0 or len(seen) < 3)
