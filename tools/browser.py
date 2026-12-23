"""The page, served from site/ and opened in headless Chrome with the GPU."""

import contextlib
import functools
import glob
import http.server
import os
import threading
from contextlib import asynccontextmanager, contextmanager
from pathlib import Path

from playwright.async_api import TimeoutError as PlaywrightTimeout
from playwright.async_api import async_playwright

SITE = Path(__file__).resolve().parent.parent / "site"
GPU = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-webgpu"]
STARTED = "window.__o || document.querySelector('#load p')?.textContent.includes('could not')"


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def serve(root=SITE):
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield f"http://127.0.0.1:{server.server_port}/"
    finally:
        server.shutdown()


@asynccontextmanager
async def chrome():
    pattern = "~/Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell"
    found = sorted(glob.glob(os.path.expanduser(pattern)), key=os.path.getmtime)
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(executable_path=found[-1] if found else None, args=GPU)
        try:
            yield browser
        finally:
            await browser.close()


async def start(page, url):
    """Waits for window.__o; raises with the loading screen's text if the page never gets there."""
    await page.goto(url)
    with contextlib.suppress(PlaywrightTimeout):
        await page.wait_for_function(STARTED, timeout=25000)
    if await page.evaluate("!!window.__o"):
        return
    raise RuntimeError(f"page did not start: {await page.inner_text('#load p')}")
