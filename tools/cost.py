import fcntl,json,sys
bank="/Users/sean/Developer/ottawa-3000/.work/splat/bank/"; L=[open(bank+n,"w") for n in("browser.lock","browser-2.lock","browser-3.lock")]
for f in L: fcntl.flock(f,fcntl.LOCK_EX)
from playwright.sync_api import sync_playwright
JS="""async () => {
  const { renderer: r, scene, camera, stuff, me } = lab, gl = r.getContext(), px = new Uint8Array(4), beds = [...stuff.beds.values()].map((b) => b.mesh), mid = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  r.setAnimationLoop(null); await new Promise((d) => setTimeout(d, 400));
  const shown = beds.map((m) => m.visible), draw = (on, shadow) => { beds.forEach((m, k) => { m.visible = on && shown[k]; }); r.shadowMap.needsUpdate = shadow; r.info.reset(); const t = performance.now(); r.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [performance.now() - t, r.info.render.calls, r.info.render.triangles]; };
  r.info.autoReset = false; const out = {};
  for (const shadow of [false, true]) { const on = [], off = []; for (let k = 0; k < 41; k += 1) { on.push(draw(true, shadow)); off.push(draw(false, shadow)); } out[shadow ? 'with shadows' : 'plain'] = { all: mid(on.map((q) => q[0])), without: mid(off.map((q) => q[0])), furniture: mid(on.map((q, k) => q[0] - off[k][0])), calls: on[9][1] - off[9][1], callsAll: on[9][1], triangles: on[9][2] - off[9][2] }; }
  const t = [], x = me.x; for (let k = 0; k < 9; k += 1) { me.x += 6; const s = performance.now(); stuff.step(); t.push(performance.now() - s); } me.x = x;
  return { ...out, step: mid(t), worst: Math.max(...t), things: stuff.shown(), beds: shown.filter(Boolean).length };
}"""
with sync_playwright() as p:
    b=p.chromium.launch(headless=True,executable_path='/Users/sean/Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell',args=["--use-angle=metal","--enable-gpu","--ignore-gpu-blocklist"])
    for job in sys.argv[1:]:
        g=b.new_page(viewport={"width":1440,"height":810}); g.goto(f"http://127.0.0.1:8336/?still&{job}",wait_until="domcontentloaded"); g.wait_for_function("window.lab && lab.tiles.size>40 && lab.stuff",timeout=60000); g.wait_for_timeout(6000); print(job); [print("  ",k,v if not isinstance(v,dict) else {a:round(c,2) for a,c in v.items()}) for k,v in g.evaluate(JS).items()]; g.close()
    b.close()
