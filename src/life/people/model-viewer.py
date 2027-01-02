import json
import os
import pathlib
import signal
import sys

from playwright.sync_api import Error, sync_playwright
from slots import slot

LANE = pathlib.Path(__file__).resolve().parents[3]
WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
RAW = WORKSHOP / "grow/raw3d"
DRACO = LANE / "node_modules/three/examples/jsm/libs/draco/gltf"


held = slot(WORKSHOP)
signal.alarm(80)
wide, tall, *jobs = sys.argv[1:]
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True,
        executable_path=str(
            pathlib.Path.home()
            / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
        ),
        args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
    )
    g = b.new_page(viewport={"width": int(wide), "height": int(tall)})
    g.on(
        "console",
        lambda m: print(m.type, m.text[:900]) if m.type in ("error", "warning") and "GPU stall" not in m.text else None,
    )
    g.on("pageerror", lambda e: print("ERROR", str(e)[:600]))
    g.route("**/raw3d/**", lambda r: r.fulfill(path=RAW / r.request.url.split("/raw3d/")[1]))
    g.route("**/draco/**", lambda r: r.fulfill(path=DRACO / r.request.url.split("/draco/")[1]))
    g.add_init_script("window.WebSocket = class extends EventTarget { send() {} close() {} }")
    g.goto("http://127.0.0.1:8330/src/life/people/model-viewer.html")
    g.wait_for_selector("body[data-ready]", state="attached", timeout=60000)
    for job in jobs:
        name, call, args = job.split("=", 2)
        try:
            told = g.evaluate("([call, args]) => looks[call](...args)", [call, json.loads(args)])
        except Error as e:
            print(name, "FAILED", str(e)[:400])
            continue
        g.screenshot(path=WORKSHOP / "bank" / f"{name}.png")
        print(name, *(told or []), sep="\n  ")
    b.close()
