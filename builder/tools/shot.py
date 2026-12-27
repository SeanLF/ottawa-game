import fcntl
import os
import pathlib
import sys
import time

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")


def slot():
    while True:
        for n in ("browser-3.lock", "browser-2.lock", "browser.lock"):
            f = open(WORKSHOP / "bank" / n, "w")
            try:
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                return f
            except OSError:
                f.close()
        time.sleep(0.2)


LOCK = slot()
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import served

served.start()
from playwright.sync_api import sync_playwright

base, *jobs = sys.argv[1:]
jobs = [l.strip() for j in jobs for l in (open(j[1:]) if j[0] == "@" else [j]) if l.strip()]
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True,
        executable_path=str(
            pathlib.Path.home()
            / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
        ),
        args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
    )
    errs = set()
    for j in jobs:
        n, q = j.split("=", 1)
        g = b.new_page(viewport={"width": 1280, "height": 720})
        g.on(
            "console",
            lambda m: (
                errs.add(m.text[:400])
                if m.type in ("error", "warning") and "favicon" not in m.text and "GPU stall" not in m.text
                else None
            ),
        )
        g.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:300]))
        g.goto(f"{base}/?still&{q}", wait_until="domcontentloaded")
        t = time.time()
        try:
            g.wait_for_function("window.lab && lab.tiles.size>40", timeout=20000)
        except Exception:
            print(n, "slow", g.evaluate("window.lab?lab.tiles.size:-1"))
        g.wait_for_timeout(3500)
        g.screenshot(path=str(WORKSHOP / f"bank/{n}.png"))
        print(
            n,
            round(time.time() - t, 1),
            "s",
            g.evaluate("[lab.tiles.size,lab.renderer.info.render.calls,lab.renderer.info.render.triangles]"),
        )
        g.close()
    b.close()
    [print("!", e) for e in list(errs)[:8]]
