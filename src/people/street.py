import pathlib
import signal
import sys

from playwright.sync_api import sync_playwright
from slots import slot

SPLAT = pathlib.Path(__file__).resolve().parents[4]


held = slot(SPLAT)
signal.alarm(110)
name, query, fleet, want, away, *turns = sys.argv[1:]
AIM = """([fleet, want, away, turn]) => {
  const { me, wheels, crowd } = lab, all = fleet === "people" ? crowd.people : wheels.rides.filter((r) => r.fleet === fleet && (want === "any" || String(r.kind) === want || r.bike === want));
  if (!window.aim) { window.aim = all.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0]; }
  const r = window.aim;
  if (!r) return `nobody of ${all.length}`;
  const face = r.dx === undefined ? r.face : Math.atan2(r.dy, r.dx), a = face + turn;
  Object.assign(me, { x: r.x + Math.cos(a) * away, y: r.y + Math.sin(a) * away, look: a + Math.PI, tilt: -0.06, lift: 0 });
  if (!window.held) { window.held = true; const roll = wheels.step, walk = crowd.step; wheels.step = () => roll(0); crowd.step = () => walk(0); }
  return `${fleet} kind ${r.kind} at ${r.x.toFixed(0)}, ${r.y.toFixed(0)}`;
}"""
ALONE = """() => {
  const T = lab.THREE, m = new T.Matrix4(), bodies = [], { me, wheels, scene } = lab;
  for (const o of scene.children) if (o.isInstancedMesh && o.visible && o.geometry.attributes.act && !o.material.isShadowMaterial) for (let k = 0; k < o.count; k += 1) { o.getMatrixAt(k, m); bodies.push([m.elements[12], -m.elements[14]]); }
  const seen = wheels.rides.filter((r) => { const ex = r.x - me.x, ey = r.y - me.y, far = Math.hypot(ex, ey); return r.rider && far < 200 && (far < 6 || (ex * Math.cos(me.look) + ey * Math.sin(me.look)) / far > 0.6); });
  return `${seen.length} bikes in view, ${seen.filter((r) => !bodies.some(([x, y]) => Math.hypot(x - r.x, y - r.y) < 0.6)).length} without a rider`;
}"""
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, executable_path="/Users/sean/Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell", args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"])
    g = b.new_page(viewport={"width": 1280, "height": 720})
    g.on("console", lambda m: print(m.type, m.text[:300]) if m.type in ("error", "warning") and not any(q in m.text for q in ("GPU stall", "breaks its contract", "descendant of", "nested")) else None)
    g.on("pageerror", lambda e: print("ERROR", str(e)[:600]))
    g.goto(f"http://127.0.0.1:8330/?still&{query}", wait_until="domcontentloaded")
    g.wait_for_function("window.lab && lab.tiles.size>40 && lab.wheels && lab.wheels.rides.length>10", timeout=40000)
    g.wait_for_timeout(5000)
    for k, turn in enumerate(turns):
        told = g.evaluate(AIM, [fleet, want, float(away), float(turn)])
        g.wait_for_timeout(900)
        g.screenshot(path=SPLAT / "bank" / f"{name}-{k}.png")
        print(name, k, told, g.evaluate("[lab.renderer.info.render.calls, lab.renderer.info.render.triangles]"), g.evaluate(ALONE))
    b.close()
