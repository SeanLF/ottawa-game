import json
import os
import pathlib
import signal
import sys

from playwright.sync_api import sync_playwright
from slots import slot

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
SPLAT = WORKSHOP
held = slot(SPLAT)
signal.alarm(110)
query, *ports = sys.argv[1:]
COST = """async () => {
  const { wheels, crowd, renderer, scene, camera } = lab, gl = renderer.getContext(), px = new Uint8Array(4), spent = { wheels: [], crowd: [], gpu: [], calls: [] }, own = { wheels: wheels.step, crowd: crowd.step };
  for (const k of ["wheels", "crowd"]) lab[k].step = (dt) => { const t = performance.now(); own[k](dt); spent[k].push(performance.now() - t); };
  for (let k = 0; k < 240; k += 1) await new Promise(requestAnimationFrame);
  wheels.step = () => {}; crowd.step = () => {};
  const mine = scene.children.filter((o) => (o.isInstancedMesh && o.geometry.attributes.act) || o.isBatchedMesh), was = mine.map((o) => o.visible);
  const draw = (on) => { mine.forEach((o, k) => { o.visible = on && was[k]; }); renderer.info.reset(); const t = performance.now(); renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [performance.now() - t, renderer.info.render.calls, renderer.info.render.triangles]; };
  const a = [], b = [];
  for (let k = 0; k < 40; k += 1) { a.push(draw(true)); b.push(draw(false)); }
  mine.forEach((o, k) => { o.visible = was[k]; });
  const mid = (l) => l.toSorted((p, q) => p - q)[Math.floor(l.length / 2)];
  return { bikes: wheels.rides.filter((r) => r.fleet === "bikes").length, rides: wheels.rides.length, people: crowd.people.length, wheelsMs: mid(spent.wheels), crowdMs: mid(spent.crowd), drawMs: mid(a.map((v) => v[0])), withoutMs: mid(b.map((v) => v[0])), calls: a[0][1] - b[0][1], triangles: a[0][2] - b[0][2], all: a[0][1] };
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
    for port in ports:
        g = b.new_page(viewport={"width": 1728, "height": 1032})
        g.on("pageerror", lambda e: print("ERROR", str(e)[:600]))
        g.goto(f"http://127.0.0.1:{port}/?still&{query}", wait_until="domcontentloaded")
        g.wait_for_function(
            "window.lab && lab.tiles.size>40 && lab.wheels && lab.wheels.rides.length>10 && lab.crowd", timeout=60000
        )
        g.wait_for_timeout(5000)
        print(port, json.dumps(g.evaluate(COST)))
        g.close()
    b.close()
