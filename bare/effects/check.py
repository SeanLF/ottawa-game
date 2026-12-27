"""Draws each named effect with its old shader and on WebGPU, and fails when they are too far apart: check.py PORT NAME..."""

import json
import os
import sys

from playwright.sync_api import sync_playwright

MOST = 0.25
port, *names = sys.argv[1:]
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.environ.get("CHROME"),
        headless=True,
        args=["--use-angle=metal", "--enable-gpu", "--enable-unsafe-webgpu"],
    )
    for name in names:
        g = b.new_page(viewport={"width": 540, "height": 270})
        said: list[str] = []
        g.on("console", lambda m, said=said: said.append(m.text[:400]) if m.type in ("error", "warning") else None)
        g.on("pageerror", lambda e, said=said: said.append(str(e)[:400]))
        g.goto(f"http://127.0.0.1:{port}/effects/?name={name}")
        g.wait_for_selector("body[data-result]", timeout=20000)
        got = json.loads(g.get_attribute("body", "data-result") or "{}")
        fine = not got.get("error") and got["old"] > 1000 and got["new"] > 1000 and got["apart"] < MOST
        bad += not fine
        g.screenshot(path=f"/tmp/effect-{name}.png")
        print("ok " if fine else "BAD", json.dumps(got), *([] if fine else said[:4]), sep="\n  " if not fine else " ")
        g.close()
    b.close()
sys.exit(bool(bad))
