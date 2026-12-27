"""Opens the packed page in the engine of Safari: it has to start, open its menu and draw its icons, without an error."""

import sys

from playwright.sync_api import sync_playwright

bad = []
with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    g = b.new_page(viewport={"width": 900, "height": 560})
    g.add_init_script("navigator.getGamepads=()=>[]")
    g.on("pageerror", lambda e: bad.append(str(e)[:300]))
    g.on(
        "console",
        lambda m: bad.append(m.text[:300]) if m.type == "error" and ("Shader" in m.text or "THREE" in m.text) else None,
    )
    g.goto(f"http://127.0.0.1:{sys.argv[1]}/", wait_until="commit")
    g.locator("[data-welcome] button").last.click(timeout=30000)
    g.wait_for_function("performance.getEntriesByName('open').length>0", timeout=60000)
    g.wait_for_timeout(1500)
    empty = g.evaluate(
        "[...document.querySelectorAll('svg.sf')].filter(e=>!/data:image/.test(e.style.getPropertyValue('--symbol'))).length"
    )
    if empty or not g.locator("svg.sf").count():
        bad.append(f"{empty} icons are empty")
    g.keyboard.press("i")
    g.wait_for_timeout(800)
    if "Continue" not in g.inner_text("body"):
        bad.append("no menu")
    if len(sys.argv) > 2:
        g.screenshot(path=sys.argv[2])
    b.close()
print("smoke", bad or "ok")
sys.exit(bool(bad))
