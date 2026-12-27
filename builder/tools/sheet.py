import fcntl
import os
import pathlib
import sys

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
L = open(WORKSHOP / "bank/browser-3.lock", "w")
fcntl.flock(L, fcntl.LOCK_EX)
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
        n, q = job.split("=", 1)
        g = b.new_page(viewport={"width": 1600, "height": 1000})
        g.on(
            "console",
            lambda m: (
                print("!", m.text[:300])
                if m.type in ("error", "warning") and "GPU stall" not in m.text and "favicon" not in m.text
                else None
            ),
        )
        g.on("pageerror", lambda e: print("PAGE", str(e)[:300]))
        g.goto(f"http://127.0.0.1:8336/sheet.mine.html?{q}")
        g.wait_for_selector("body[data-done]", timeout=60000)
        g.screenshot(path=str(WORKSHOP / f"bank/{n}.png"))
        g.close()
    b.close()
