import pathlib
import sys
import time

from playwright.sync_api import sync_playwright

bad = []
with sync_playwright() as p:
    b = p.webkit.launch(executable_path=str(pathlib.Path.home() / "Library/Caches/ms-playwright/webkit-2405/pw_run.sh"))
    g = b.new_page(viewport={"width": 900, "height": 560})
    g.on("pageerror", lambda e: bad.append((e.stack or str(e))[:400]))
    g.on(
        "console",
        lambda m: bad.append(m.text[:300]) if m.type == "error" and ("Shader" in m.text or "THREE" in m.text) else None,
    )
    t = time.time()
    g.goto(
        "http://127.0.0.1:8358/?still&dream=0&style=" + sys.argv[1] + "&month=7&hour=13&x=270&y=530&look=0.53",
        wait_until="commit",
    )
    g.wait_for_function("document.body.innerText.includes('Search')", timeout=35000)
    x = g.evaluate("[lab.me.x,lab.me.y]")
    g.keyboard.down("w")
    g.wait_for_timeout(1500)
    g.keyboard.up("w")
    y = g.evaluate("[lab.me.x,lab.me.y]")
    if abs(x[0] - y[0]) + abs(x[1] - y[1]) < 0.5:
        bad.append("he does not walk")
    g.keyboard.press("i")
    g.wait_for_timeout(400)
    if "Continue" not in g.inner_text("body") or "Quit" not in g.inner_text("body"):
        bad.append("no menu")
    b.close()
print("smoke", sys.argv[1], round(time.time() - t, 1), "s", bad or "ok")
sys.exit(bool(bad))
