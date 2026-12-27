import fcntl
import os
import pathlib
import sys

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
ONLY = [n for n in os.environ.get("ONLY", "").split(",") if n]
bank = WORKSHOP / "bank"
L = [open(bank / n, "w") for n in ("browser.lock", "browser-2.lock", "browser-3.lock")]
for f in L:
    fcntl.flock(f, fcntl.LOCK_EX)
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import served

served.start()
from playwright.sync_api import sync_playwright

JS = """async (ONLY) => {
  const { renderer: r, scene, camera, stuff } = lab, gl = r.getContext(), px = new Uint8Array(4), all = [...stuff.beds.values()], lids = [scene.getObjectByName("covers")].filter((m) => m?.visible), mid = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  r.setAnimationLoop(null); await new Promise((d) => setTimeout(d, 400)); r.info.autoReset = false; r.shadowMap.autoUpdate = false;
  const meshes = all.map((b) => b.mesh).filter((m) => m.visible && m.count), mine = new Set([...meshes, ...lids]);
  for (const o of scene.children) if (!o.isLight && !mine.has(o)) o.visible = false;
  const TIMES = 16, draw = (on, shadow) => { for (const m of mine) m.visible = on.has(m); r.info.reset(); const t = performance.now(); for (let k = 0; k < TIMES; k += 1) { r.shadowMap.needsUpdate = shadow; r.render(scene, camera); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [(performance.now() - t) / TIMES, r.info.render.calls / TIMES, r.info.render.triangles / TIMES]; };
  const cost = (list, shadow = false, n = 60) => { const on = new Set(list), none = new Set(), d = []; let calls = 0, tris = 0; draw(on, shadow); draw(none, shadow); for (let k = 0; k < n; k += 1) { const first = k % 2, p = draw(first ? on : none, shadow), q = draw(first ? none : on, shadow), [a, b] = first ? [p, q] : [q, p]; d.push(a[0] - b[0]); calls = a[1] - b[1]; tris = a[2] - b[2]; } d.sort((x, y) => x - y); const at = (f) => +d[Math.floor(f * n)].toFixed(3); return { ms: at(0.5), quarter: at(0.25), three: at(0.75), calls, tris: Math.round(tris), things: list.reduce((s, m) => s + m.count, 0) }; };
  const by = (re) => meshes.filter((m) => re.test(m.name)), out = { nothing: cost([]), furniture: cost(meshes), lamps: cost(by(/^lamp_/)), signals: cost(by(/^signal_/)), "light discs": cost(by(/^(flare|pool)/)), rest: cost(meshes.filter((m) => !/^(lamp_|signal_|flare|pool)/.test(m.name))), covers: cost(lids), "with shadows": cost(meshes, true) };
  const top = meshes.map((m) => [m.name, m.count, Math.round((m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3)]).map((q) => [...q, q[1] * q[2]]).sort((x, y) => y[3] - x[3]).slice(0, 12);
  const e = camera.matrixWorld.elements, dx = -e[8], dz = -e[10], long = Math.hypot(dx, dz), half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.12, kept = new Map();
  for (const m of meshes) { const a = m.instanceMatrix.array, was = a.slice(0, m.count * 16), had = m.count; let n = 0; for (let k = 0; k < had; k += 1) { const x = was[k * 16 + 12] - e[12], z = was[k * 16 + 14] - e[14], d = Math.hypot(x, z); if (d < 9 || (x * dx + z * dz) / (d * long) > Math.cos(half)) { a.set(was.subarray(k * 16, k * 16 + 16), n * 16); n += 1; } } kept.set(m, had); m.count = n; m.instanceMatrix.needsUpdate = true; }
  out["only in view"] = cost(meshes.filter((m) => m.count)); return { ...out, top };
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
    for job in sys.argv[1:]:
        g = b.new_page(viewport={"width": 1440, "height": 810})
        g.goto(f"http://127.0.0.1:8336/?still&{job}", wait_until="domcontentloaded")
        g.wait_for_function("window.lab && lab.tiles.size>40 && lab.stuff", timeout=60000)
        g.wait_for_timeout(6000)
        print(job)
        [print("  ", k, v if not isinstance(v, dict) else v) for k, v in g.evaluate(JS, ONLY).items()]
        g.close()
    b.close()
