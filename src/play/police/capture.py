import json
import os
import pathlib
import signal
import sys

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve()
sys.path.insert(0, str(HERE.parents[2] / "life/people"))
from slots import slot

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
out, page = pathlib.Path(sys.argv[1]), sys.argv[2]
held = slot(WORKSHOP)
signal.alarm(88)
READ = """async (name) => {
  const THREE = await import('/node_modules/three/build/three.module.js').catch(() => null), { drawers } = await import('/src/play/rides/index.ts'), { rows } = await import('/src/play/player/move.ts'), { me } = await import('/src/base/core/runtime-globals.ts'), { shown } = { shown: (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; } };
  const [ride, dream] = name.split(' '), kids = [], scene = { add: (...all) => kids.push(...all), remove() {} };
  me.dream = dream ? 1 : 0;
  const draw = await drawers[rows[ride].draw](scene, rows[ride]), pose = { x: 0, y: 0, z: 0, face: 0, lean: 0, ahead: 0, down: 0, jolt: 0, nod: 0, beat: 0, stop: 1, on: null, bend: 0, line: 0, under: () => 0 };
  for (let k = 0; k < 40; k += 1) draw(0.05, pose);
  const parts = [], all = kids.find((k) => k.name === ride) ?? kids[0];
  all.updateMatrixWorld(true);
  all.traverse((o) => {
    if (!o.isMesh || !shown(o) || o.material.isShadowMaterial || o.geometry.getAttribute('joints')) return;
    const g = o.geometry, tone = g.getAttribute('color'), at = g.getAttribute('position'), up = g.getAttribute('normal'), base = o.material.color, own = [];
    for (let k = 0; k < at.count; k += 1) own.push(...[0, 1, 2].map((q) => (o.material.vertexColors && tone ? tone.getComponent(k, q) : 1) * [base.r, base.g, base.b][q]));
    const index = g.index ? [...g.index.array] : Array.from({ length: at.count }, (_, k) => k), many = o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < many; k += 1) { const m = o.matrixWorld.clone(); if (o.isInstancedMesh) { const i = o.matrixWorld.clone(); o.getMatrixAt(k, i); m.multiply(i); } parts.push({ glows: !!o.material.isMeshBasicMaterial, clear: o.material.transparent === true, matrix: m.elements.slice(), at: [...at.array].map((v) => +v.toFixed(5)), up: [...up.array].map((v) => +v.toFixed(4)), tone: own.map((v) => +v.toFixed(4)), index }); }
  });
  return { names: kids.map((k) => k.name), parts };
}"""
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True,
        executable_path=str(
            pathlib.Path.home()
            / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
        ),
        args=["--use-angle=metal", "--mute-audio"],
    )
    g = b.new_page()
    g.on("pageerror", lambda e: print("ERROR", str(e)[:300]))
    g.route(
        "**/empty.html",
        lambda r: r.fulfill(content_type="text/html", body="<!doctype html><title>x</title><body></body>"),
    )
    g.goto(f"{page}/empty.html")
    for name in sys.argv[3:]:
        try:
            got = g.evaluate(READ, name)
        except Exception as e:
            print(name, "failed", str(e)[:400])
            continue
        (out / f"{name.replace(' ', '-')}.json").write_text(json.dumps(got["parts"]))
        print(
            name,
            got["names"],
            len(got["parts"]),
            "parts",
            sum(len(q["index"]) for q in got["parts"]) // 3,
            "triangles",
            [len(q["index"]) // 3 for q in got["parts"]][:12],
        )
    b.close()
