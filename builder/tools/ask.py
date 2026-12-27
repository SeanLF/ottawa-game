import fcntl
import os
import pathlib
import sys
import time

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
BANK = WORKSHOP / "bank"


def slot(since=None):
    if since is None:
        since = time.time()
    while True:
        for n in ("browser-3.lock", "browser-2.lock", "browser.lock"):
            f = open(BANK / n, "w")
            try:
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                return f
            except OSError:
                f.close()
        if time.time() - since > 5:
            f = open(BANK / ("browser-3.lock", "browser-2.lock")[os.getpid() % 2], "w")
            fcntl.flock(f, fcntl.LOCK_EX)
            return f
        time.sleep(0.2)


L = slot()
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
    g = b.new_page(viewport={"width": 1280, "height": 720})
    g.on("console", lambda m: print("!", m.text[:300]) if m.type == "error" and "listed twice" not in m.text else None)
    g.goto(
        f"http://127.0.0.1:{sys.argv[3] if len(sys.argv) > 3 else 8336}/?still&{sys.argv[1]}",
        wait_until="domcontentloaded",
    )
    g.wait_for_function("window.lab && lab.tiles.size>40", timeout=60000)
    g.wait_for_timeout(5000)
    print(g.evaluate(sys.argv[2]))
    b.close()
