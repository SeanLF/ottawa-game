"""One look at the public page, served from dist-public: uv run --no-project --with playwright==1.66.1 python checks/open.py <picture.png>. Says what was missing, who else was asked, and where "Send feedback" leads."""

import collections
import os
import subprocess
import sys
import time
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

import page as P

HERE = os.path.dirname(os.path.abspath(__file__))
server = subprocess.Popen(["node", os.path.join(HERE, "../open/serve.ts")], stdout=subprocess.PIPE, text=True)
base = server.stdout.readline().strip()
print("server", server.pid, base, flush=True)
held, lost, hosts, said, kinds, tabs = P.slot(False), [], collections.Counter(), [], collections.Counter(), []
since = time.time()
try:
    with sync_playwright() as p:
        b = p.chromium.launch(
            headless=True, executable_path=P.SHELL, args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
        )
        try:
            c = b.new_context(viewport={"width": 1440, "height": 810}, locale=os.environ.get("TONGUE", "en-CA"))
            c.route("https://github.com/**", lambda r: (tabs.append(r.request.url), r.abort()))
            g = c.new_page()
            g.on(
                "response",
                lambda r: (
                    hosts.update([urlparse(r.url).netloc]),
                    kinds.update([urlparse(r.url).path.split("/")[1]]) if r.url.startswith(base) else None,
                    lost.append(f"{r.status} {r.url}") if r.status >= 400 else None,
                ),
            )
            g.on("requestfailed", lambda r: lost.append(f"failed {r.url} {r.failure}"))
            g.on(
                "console",
                lambda m: (
                    said.append(m.text[:240]) if m.type in ("error", "warning") and "GPU stall" not in m.text else None
                ),
            )
            g.on("pageerror", lambda e: said.append("PAGE " + str(e)[:300]))
            g.goto(f"{base}/", wait_until="domcontentloaded")
            g.wait_for_function("() => performance.getEntriesByName('open').length > 0", timeout=45000)
            print(
                "open after",
                round(time.time() - since, 1),
                "s; alone in its process:",
                g.evaluate("crossOriginIsolated"),
                flush=True,
            )
            time.sleep(1)
            g.screenshot(path=sys.argv[1].replace(".png", "-start.png"))
            g.keyboard.press("Enter")
            time.sleep(1)
            g.keyboard.press("Enter")
            time.sleep(2)
            g.screenshot(path=sys.argv[1])
            g.mouse.move(700, 420)
            g.keyboard.press("KeyF")
            time.sleep(1.5)
            g.keyboard.press("KeyI")
            time.sleep(2)
            g.screenshot(path=sys.argv[1].replace(".png", "-menu.png"))
            g.keyboard.press("Escape")
            time.sleep(0.5)
            for url in tabs:
                q = parse_qs(urlparse(url).query)
                print("asks at", url.split("?")[0], "|", q["title"][0], "|", q["body"][0].replace("\n", " / "))
            g.keyboard.press("KeyT")
            time.sleep(9)
            g.screenshot(path=sys.argv[1].replace(".png", "-2.png"))
        finally:
            b.close()
finally:
    for f in held:
        f.close()
    server.terminate()
    server.wait()
print("took", round(time.time() - since, 1), "s")
print("hosts", dict(hosts))
print("files", dict(kinds))
print("missing", len(lost))
print("\n".join(sorted(set(lost))[:40]))
print("said", len(said))
print("\n".join(sorted(set(said))[:20]))
