"""He stands still for a minute and the page must neither grow nor throw much away: checks/memory.py PORT [market winter].
WebKit's own log of its collections says how much was made. When that is too much, Chrome names the five largest makers; it counts plain numbers too, so only their order holds."""

import datetime
import json
import os
import re
import statistics
import subprocess
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE, CACHE = Path(__file__).parent, Path.home() / "Library/Caches/ms-playwright"
WEBKIT, CHROME = (
    CACHE / "webkit-2405/pw_run.sh",
    CACHE / "chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell",
)
PLACES = {"market": "x=371&y=696&look=0&dream=0", "winter": "x=393&y=88&look=0&dream=0&month=1&hour=15"}
MAY_MAKE, MAY_GROW, MAY_HOLD, STANDS, SETTLES = 1500, 60, 3200, 60, 20
LOG = {f"{x}JSC_{k}": v for x in ("", "__XPC_") for k, v in (("logGC", "1"), ("useOSLog", "info"))}


def table():
    return {
        int(p): (int(u), c)
        for p, u, c in (
            l.split(None, 2)
            for l in subprocess.run(
                ["ps", "-axo", "pid=,ppid=,command="], capture_output=True, text=True
            ).stdout.splitlines()
        )
    }


def ours(ps, pid):
    while pid > 1 and pid in ps:
        if pid == os.getpid():
            return True
        pid = ps[pid][0]
    return False


def size(pid):
    t = subprocess.run(["footprint", "-f", "bytes", str(pid)], capture_output=True, text=True).stdout
    return [
        int(m[1]) >> 20 if (m := re.search(p, t, re.M)) else 0
        for p in (r"Footprint: (\d+) B", r"^\s*(\d+) B .*WebKit Malloc$")
    ]


def opened(browser, port, query):
    """A publish must not reload the page in the middle, so it always gets the same start page and no news."""
    g = browser.new_page(viewport={"width": 1440, "height": 810})
    home = g.request.get(f"http://127.0.0.1:{port}/").text()
    g.route("**/news*", lambda r: r.abort())
    g.route(f"http://127.0.0.1:{port}/", lambda r: r.fulfill(body=home, content_type="text/html"))
    g.goto(f"http://127.0.0.1:{port}/?{query}")
    g.mouse.move(700, 400)
    return g


def stand(port, name, late):
    time.sleep(late)
    with sync_playwright() as p:
        b = p.webkit.launch(headless=True, executable_path=WEBKIT, env={**os.environ, **LOG})
        g = opened(b, port, PLACES[name])
        ps = table()
        app = next(x for x, (_, c) in ps.items() if "MacOS/Playwright" in c and ours(ps, x))
        page = None
        while page is None:
            time.sleep(1)
            page = min(
                (x for x, (_, c) in table().items() if "WebKit.WebContent" in c and x > app and size(x)[0] > 500),
                default=None,
            )
        g.wait_for_function("Number(document.body.dataset.tiles) >= 100", timeout=90000)
        time.sleep(SETTLES)
        start = time.time()
        rows = []
        while time.time() - start < STANDS:
            rows.append(size(page))
            time.sleep(1.5)
        text = subprocess.run(
            [
                "/usr/bin/log",
                "show",
                "--last",
                f"{int(time.time() - start)}s",
                "--info",
                "--debug",
                "--style",
                "compact",
                "--predicate",
                f'processID == {page} AND subsystem == "com.apple.JavaScriptCore" AND eventMessage CONTAINS "START M"',
            ],
            capture_output=True,
            text=True,
        ).stdout
        b.close()
    seen = [
        (datetime.datetime.fromisoformat(d).timestamp(), float(kb) / 1024)
        for d, kb in re.findall(r"^(\S+ \d\d:\d\d:\d\d\.\d+) .*?ca=([\d.]+)kb", text, re.M)
    ]
    made = sum(mb for _, mb in seen[1:]) / (seen[-1][0] - seen[0][0]) * 60 if len(seen) > 2 else None
    low = [statistics.median(r[1] for r in part) for part in (rows[:7], rows[-7:])]
    return name, made, len(seen), low[1] - low[0], rows[-1][0]


def makers(port, name, secs=20):
    with sync_playwright() as p:
        b = p.chromium.launch(
            headless=True, executable_path=CHROME, args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
        )
        g = opened(b, port, PLACES[name])
        g.wait_for_function("Number(document.body.dataset.tiles) >= 100", timeout=90000)
        g.wait_for_timeout(SETTLES * 1000)
        c = g.context.new_cdp_session(g)
        c.send("HeapProfiler.enable")
        c.send(
            "HeapProfiler.startSampling",
            {
                "samplingInterval": 8192,
                "includeObjectsCollectedByMajorGC": True,
                "includeObjectsCollectedByMinorGC": True,
            },
        )
        g.wait_for_timeout(secs * 1000)
        profile = c.send("HeapProfiler.stopSampling")["profile"]
        print(
            subprocess.run(
                ["node", HERE / "makers.mjs"],
                input=json.dumps({"profile": profile, "minutes": secs / 60}),
                capture_output=True,
                text=True,
            ).stdout,
            end="",
            flush=True,
        )
        b.close()


if __name__ == "__main__":
    port, names, bad = sys.argv[1], sys.argv[2:] or list(PLACES), 0

    def say(ok, what):
        global bad
        bad += not ok
        print("ok  " if ok else "BAD ", what, flush=True)

    with ProcessPoolExecutor(2) as pool:
        for name, made, times, grown, holds in pool.map(
            stand, [port] * len(names), names, [15 * (k % 2) for k in range(len(names))]
        ):
            much = made is None or made > MAY_MAKE
            say(
                not much,
                f"{name}: WebKit wrote no log of its collections"
                if made is None
                else f"{name}: standing throws away {made:.0f} MB a minute in {times} collections, at most {MAY_MAKE}",
            )
            say(grown < MAY_GROW, f"{name}: a minute of standing adds {grown:.0f} MB, at most {MAY_GROW}")
            say(holds < MAY_HOLD, f"{name}: the page holds {holds} MB, at most {MAY_HOLD}")
            if made and much:
                makers(port, name)
    sys.exit(bool(bad))
