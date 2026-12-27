import os

os.nice(10)
import os
import pathlib
import sys
import time

PORT = os.environ.get("LOOK", "8317")
from playwright.sync_api import sync_playwright

out, wait, *spots = sys.argv[1:]
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True,
        executable_path=str(
            pathlib.Path.home()
            / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
        ),
        args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
    )
    g = b.new_page(viewport={"width": 1440, "height": 810})
    seen = set()

    def say(k, t):
        if t[:120] not in seen:
            seen.add(t[:120])
            print(k, t[:700])

    g.on(
        "console",
        lambda m: say(m.type, m.text) if m.type in ("error", "warning") and "GPU stall" not in m.text else None,
    )
    g.on("pageerror", lambda e: say("ERROR", str(e)))
    for n, s in enumerate(spots):
        t = time.time()
        g.goto("http://127.0.0.1:" + PORT + "/?still&" + s)
        g.wait_for_timeout(int(float(wait) * 1000))
        g.screenshot(path=f"{out}-{n}.png")
        print(n, s, g.evaluate("()=>JSON.stringify(document.body.dataset)"), round(time.time() - t, 1), "s")
    b.close()
