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
name, query, away, *rest = sys.argv[1:]
LINE = """async ([away, seed, plain]) => {
  const { me, wheels, crowd, scene, uni } = lab, mod = await import("/src/life/traffic/cyclists.ts"), { company } = await import("/src/life/people/instanced-people.ts"), motion = await import("/src/life/people/motion.ts"), core = await import("/src/base/core/runtime-globals.ts");
  const own = await mod.riders(scene), folk = await company(scene), T = lab.THREE, place = new T.Matrix4(), yard = wheels.rides.find((r) => r.fleet === "bikes" || r.fleet === "cars").yard, bikes = yard.list.map((v, k) => [v.id, k]).filter(([id]) => id.startsWith("bike-"));
  window.base ??= { ...me };
  const { x, y, look } = window.base, fx = Math.cos(look), fy = Math.sin(look), sx = Math.sin(look), sy = -Math.cos(look), made = [], paints = ["#2f6f5e", "#23518c", "#b8322a", "#e6e4dc", "#1d1f22", "#d9a21c"], used = new Set();
  let s = seed; const chance = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const r of wheels.rides) { yard.cars.setVisibleAt(r.draw, false); yard.shade.setVisibleAt(r.draw, false); if (r.rider && r.rider.slot >= 0) yard.cars.setVisibleAt(r.rider.slot, false); }
  wheels.step = () => {}; crowd.step = () => {};
  core.uni.uT.value += 0.001; own.begin();
  const ground = (px, py) => crowd.people.concat(wheels.rides).reduce((b, p) => (Math.hypot(p.x - px, p.y - py) < Math.hypot(b.x - px, b.y - py) ? p : b)).z;
  for (let k = 0; k < 6; k += 1) {
    const side = (k - 2.5) * 1.05, px = x + fx * away + sx * side, py = y + fy * away + sy * side, turn = look + Math.PI + 0.55, z = window.level ?? ground(px, py), [, kind] = bikes[k % bikes.length], slot = yard.slots.pop();
    window.level = z;
    const r = { x: px, y: py, kind, v: 0, paint: new T.Color(paints[k]), draw: slot, look: 0, move: { ...motion.start(0, 0), crank: k * 1.1 }, yard, rider: null };
    own.mount(r, made, chance); made.push(r); used.add(r.rider.who);
    if (plain) { if (r.rider.slot >= 0) yard.slots.push(r.rider.slot); r.rider.slot = -1; }
    place.makeRotationY(turn + Math.PI / 2).setPosition(px, z + 0.02, -py);
    yard.cars.setGeometryIdAt(slot, yard.shapeAt[kind * 2]).setMatrixAt(slot, place);
    yard.cars.setColorAt(slot, new T.Vector4((await import("/src/life/traffic/vehicle-renderer.ts")).packed(r.paint), 0, 0, own.wind(r)));
    yard.cars.setVisibleAt(slot, true); yard.shade.setGeometryIdAt(slot, yard.shadeAt[kind * 2 + 1]).setMatrixAt(slot, place); yard.shade.setVisibleAt(slot, true);
    own.show(r, place);
  }
  const free = folk.list.map((_, k) => k).filter((k) => !used.has(k)), names = [];
  for (let k = 0; k < 6; k += 1) { const side = (k - 2.5) * 1.05 + 0.5, px = x + fx * (away + 1.3) + sx * side, py = y + fy * (away + 1.3) + sy * side, who = free[Math.floor(k * free.length / 6)], act = folk.list[who].acts.stand; names.push(folk.list[who].id); folk.put(who, px, py, window.level, look + Math.PI + 0.3, 1, [act[0], act[1], 0, 20 * k]); }
  Object.assign(me, { tilt: -0.12 });
  return { riders: made.map((r) => folk.list[r.rider.who].id), walkers: names };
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
    g = b.new_page(viewport={"width": 1728, "height": 1032})
    g.on("pageerror", lambda e: print("ERROR", str(e)[:600]))
    g.goto(f"http://127.0.0.1:8330/?still&{query}", wait_until="domcontentloaded")
    g.wait_for_function(
        "window.lab && lab.tiles.size>40 && lab.wheels && lab.wheels.rides.length>10 && lab.crowd", timeout=60000
    )
    g.wait_for_timeout(5000)
    print(json.dumps(g.evaluate(LINE, [float(away), int(rest[0]) if rest else 7, False])))
    g.wait_for_timeout(900)
    g.screenshot(path=SPLAT / "bank" / f"{name}.png")
    b.close()
