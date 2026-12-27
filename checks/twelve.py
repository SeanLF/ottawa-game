import fcntl
import json
import os
import pathlib
import signal
import subprocess
import sys

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
BANK = str(WORKSHOP / "bank") + "/"
SHELL = str(
    pathlib.Path.home()
    / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
)
BASE, HOURS = os.environ.get("PAGE", "http://127.0.0.1:8337"), [10, 12, 15, 17, 19, 13]
seed, name = int(sys.argv[1]) if len(sys.argv) > 1 else 1, sys.argv[2] if len(sys.argv) > 2 else "mall-twelve"
points = json.loads(subprocess.check_output(["node", f"{HERE}/twelve.ts", str(seed), "12"], text=True))
SEEN = """() => { const v = new lab.THREE.Vector3(), eye = lab.camera, all = lab.mall.seen(); eye.updateMatrixWorld(); return all.filter(([x, y, z]) => { v.set(x, z + 1, -y); const far = v.distanceTo(eye.position); v.project(eye); return far < 45 && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; }).length; }"""
shots, told = {}, []


def visit(p, dream, part):
    with open(BANK + "browser.lock", "w") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        signal.alarm(85)
        b = p.chromium.launch(
            headless=True, executable_path=SHELL, args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
        )
        g = b.new_page(viewport={"width": 1440, "height": 810})
        g.on("pageerror", lambda e: told.append("PAGE " + str(e)[:200]))
        first = points[part[0]]
        g.goto(
            f"{BASE}/?still&month=12&hour=15&lift=0&tilt=0&dream={dream}&x={first['x']}&y={first['y']}&look={first['look']}&indoors={first['level']}",
            wait_until="domcontentloaded",
        )
        g.wait_for_function("document.body.dataset.hallFull", timeout=70000)
        for k in part:
            o = points[k]
            g.evaluate(
                "([o, h]) => { const { me, walker, mall } = lab; me.x = o.x; me.y = o.y; me.look = o.look; me.tilt = 0; if (me.indoors !== o.level) { me.indoors = o.level; walker.stand(mall.walk.story(o.level).floor); } lab.world.set({ hour: h }); }",
                [o, HOURS[k % len(HOURS)]],
            )
            g.wait_for_timeout(2600)
            path = f"{BANK}{name}-{k}-{dream}.png"
            g.screenshot(path=path)
            shots[k, dream] = path
            people, fps, tris = (
                g.evaluate(SEEN),
                g.evaluate("document.body.dataset.fps"),
                g.evaluate("document.body.dataset.tris"),
            )
            told.append(
                f"{k + 1:2} {'solarpunk' if dream else 'today    '} level {o['level']} at {o['x']},{o['y']} look {o['look']}: {people} people in view, {fps} fps, {int(tris) / 1e6:.1f} M triangles{'  NOBODY' if not people else ''}"
            )
        b.close()
        signal.alarm(0)


with sync_playwright() as p:
    for dream in (0, 1):
        for k in range(0, 12, 2):
            visit(p, dream, [k, k + 1])
W, H = 480, 270
sheet = Image.new("RGB", (W * 4 + 24, (H + 6) * 6), "white")
draw = ImageDraw.Draw(sheet)
for (k, dream), path in shots.items():
    x, y = (k % 2) * (W * 2 + 24) + dream * W, (k // 2) * (H + 6)
    sheet.paste(Image.open(path).convert("RGB").resize((W, H), Image.LANCZOS), (x, y))
    draw.text(
        (x + 8, y + 8),
        f"{k + 1}  {'Solarpunk' if dream else 'Today'}  level {points[k]['level']}",
        fill="white",
        stroke_width=2,
        stroke_fill="black",
    )
sheet.save(f"{BANK}{name}.png")
print("\n".join(told))
sys.exit(any("NOBODY" in t or "PAGE" in t for t in told))
