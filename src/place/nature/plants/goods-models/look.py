import pathlib
import sys

from playwright.sync_api import sync_playwright

home, picture, across, turn, *ids = sys.argv[1:]
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True,
        executable_path=str(
            pathlib.Path.home()
            / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
        ),
        args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
    )
    g = b.new_page(viewport={"width": 1800, "height": 1200})
    g.on(
        "console",
        lambda m: print(m.type, m.text[:300]) if m.type in ("error", "warning") and "GPU stall" not in m.text else None,
    )
    g.on("pageerror", lambda e: print("ERROR", str(e)[:600]))
    g.route("**/shop-raw/**", lambda r: r.fulfill(path=pathlib.Path(home) / r.request.url.split("/shop-raw/")[1]))
    g.goto("http://127.0.0.1:8322/src/place/nature/plants/goods-models/look.html")
    g.wait_for_selector("body[data-ready]", state="attached", timeout=60000)
    print("\n".join(g.evaluate("([a, b, c]) => show(a, b, c)", [ids, int(across), float(turn)])))
    g.screenshot(path=picture)
    b.close()
