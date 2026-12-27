import contextlib
import fcntl
import os
import pathlib
import time

from playwright.sync_api import sync_playwright

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
BANK = str(WORKSHOP / "bank") + "/"
SHELL = str(
    pathlib.Path.home()
    / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
)
BASE = os.environ.get("PAGE", "http://127.0.0.1:8332")
PAD = """window.pad = { id: "DualSense Wireless Controller", index: 0, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.pad];"""
kept = []


def slot(alone):
    if kept and not alone:
        return []
    names = ["browser.lock", "browser-2.lock"]
    since = time.time()
    while True:
        held = []
        for n in names:
            f = open(BANK + n, "w")
            try:
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                held.append(f)
            except OSError:
                f.close()
            if held and not alone:
                return held
        if len(held) == len(names):
            return held
        for f in held:
            f.close()
        if not alone and time.time() - since > 5:
            f = open(BANK + names[os.getpid() % 2], "w")
            fcntl.flock(f, fcntl.LOCK_EX)
            return [f]
        time.sleep(0.3)


@contextlib.contextmanager
def page(query, wide=1440, high=810, alone=False, tiles=30, pad=False, look="light"):
    held = slot(alone)
    if not alone and held:
        kept.extend(held)
        held = []
    with sync_playwright() as p:
        b = p.chromium.launch(
            headless=True, executable_path=SHELL, args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
        )
        g = b.new_page(viewport={"width": wide, "height": high}, color_scheme=look)
        g.said = []
        g.add_init_script(PAD if pad else "navigator.getGamepads = () => [];")
        g.on(
            "console",
            lambda m: (
                g.said.append(m.text[:300])
                if m.type in ("error", "warning") and "GPU stall" not in m.text and "favicon" not in m.text
                else None
            ),
        )
        g.on("pageerror", lambda e: g.said.append("PAGE " + str(e)[:300]))
        g.goto(f"{BASE}/?{query}", wait_until="domcontentloaded")
        g.wait_for_function("n => Number(document.body.dataset.tiles) >= n", arg=tiles, timeout=60000)
        try:
            yield g
        finally:
            b.close()
            for f in held:
                f.close()


def picture(g, name):
    path = f"{BANK}shell-{name}.png"
    g.screenshot(path=path)
    return path
