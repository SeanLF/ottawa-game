import fcntl
import os
import pathlib
import sys

from playwright.sync_api import sync_playwright

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
lock = open(WORKSHOP / "bank/browser-3.lock", "w")
fcntl.flock(lock, fcntl.LOCK_EX)
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True,
        executable_path=str(
            pathlib.Path.home()
            / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
        ),
    )
    g = b.new_page(viewport={"width": int(sys.argv[3]), "height": int(sys.argv[4])})
    g.on("pageerror", lambda e: print("!", e))
    g.goto(sys.argv[1])
    g.wait_for_function("document.title=='ready'", timeout=20000)
    g.screenshot(path=sys.argv[2])
    b.close()
