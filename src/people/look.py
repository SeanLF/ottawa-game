import fcntl
import json
import pathlib
import signal
import sys
import time

from playwright.sync_api import sync_playwright

LANE = pathlib.Path(__file__).resolve().parents[2]
SPLAT = LANE.parents[1]
RAW = SPLAT / "grow/raw3d"
DRACO = LANE / "node_modules/three/examples/jsm/libs/draco/gltf"


def slot():
    while True:
        for name in ("browser.lock", "browser-2.lock"):
            f = open(SPLAT / "bank" / name, "w")
            try:
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                return f
            except OSError:
                f.close()
        time.sleep(0.2)


held = slot()
signal.alarm(80)
wide, tall, *jobs = sys.argv[1:]
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, executable_path="/Users/sean/Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell", args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"])
    g = b.new_page(viewport={"width": int(wide), "height": int(tall)})
    g.on("console", lambda m: print(m.type, m.text[:900]) if m.type in ("error", "warning") and "GPU stall" not in m.text else None)
    g.on("pageerror", lambda e: print("ERROR", str(e)[:600]))
    g.route("**/raw3d/**", lambda r: r.fulfill(path=RAW / r.request.url.split("/raw3d/")[1]))
    g.route("**/draco/**", lambda r: r.fulfill(path=DRACO / r.request.url.split("/draco/")[1]))
    g.goto("http://127.0.0.1:8330/src/people/look.html")
    g.wait_for_selector("body[data-ready]", state="attached", timeout=60000)
    for job in jobs:
        name, call, args = job.split("=", 2)
        told = g.evaluate("([call, args]) => looks[call](...args)", [call, json.loads(args)])
        g.screenshot(path=SPLAT / "bank" / f"{name}.png")
        print(name, *(told or []), sep="\n  ")
    b.close()
