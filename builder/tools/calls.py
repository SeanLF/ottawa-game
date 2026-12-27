import fcntl
import os
import pathlib
import sys

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
f = open(WORKSHOP / "bank/browser-3.lock", "w")
fcntl.flock(f, fcntl.LOCK_EX)
from playwright.sync_api import sync_playwright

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
        for port in (8317, 8336):
            g = b.new_page(viewport={"width": 1440, "height": 810})
            g.goto(f"http://127.0.0.1:{port}/?still&{job}", wait_until="domcontentloaded")
            g.wait_for_function("window.lab && lab.tiles.size>40", timeout=60000)
            g.wait_for_timeout(6000)
            print(
                port,
                job[:44],
                g.evaluate(
                    "()=>{const r=lab.renderer;r.setAnimationLoop(null);r.info.autoReset=false;r.info.reset();r.shadowMap.needsUpdate=false;r.render(lab.scene,lab.camera);return [r.info.render.calls,r.info.render.triangles]}"
                ),
            )
            g.close()
    b.close()
