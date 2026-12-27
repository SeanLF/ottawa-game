import pathlib
import subprocess
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

WEBKIT = str(pathlib.Path.home() / "Library/Caches/ms-playwright/webkit-2405/pw_run.sh")
WAYS = (
    ("a plain reload", "ok", ""),
    ("a reload that is refused", "cut", ""),
    ("a reload that gets no answer", "hang", ""),
    ("two reloads right after each other", "slow", "location.reload(); location.reload()"),
    ("a reload that is stopped", "slow", "location.reload(); setTimeout(() => window.stop(), 300)"),
    ("a reload with the pointer locked", "ok", "document.body.requestPointerLock?.()"),
)
server = subprocess.Popen(["node", "--no-warnings", "checks/reload.mjs"], stdout=subprocess.PIPE, text=True)
base = f"http://127.0.0.1:{server.stdout.readline().strip()}"
bad = 0
get = lambda path: urllib.request.urlopen(base + path).read().decode()
try:
    with sync_playwright() as p:
        b = p.webkit.launch(executable_path=WEBKIT)
        for name, mode, extra in WAYS:
            get("/set/ok/a")
            g = b.new_page()
            g.goto(base)
            g.wait_for_timeout(700)
            get(f"/set/{mode}/b")
            start = time.time()
            took = None
            if extra:
                g.evaluate(f"() => {{ {extra} }}")
            get("/fresh")
            while took is None and time.time() - start < 30:
                g.wait_for_timeout(250)
                if mode != "ok" and time.time() - start > 6:
                    get("/set/ok/b")
                    mode = "ok"
                try:
                    took = round(time.time() - start, 1) if g.evaluate("window.build") == "b" else None
                except Exception:
                    pass
            g.wait_for_timeout(1200)
            lines = get("/set/ok/b")
            ok = took is not None and lines == "1"
            bad += not ok
            print("ok  " if ok else "BAD ", name, "| new version after", took, "s | open lines", lines, flush=True)
            g.close()
        b.close()
finally:
    server.terminate()
sys.exit(bad)
