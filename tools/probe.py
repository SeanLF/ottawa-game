import asyncio, http.server, threading, functools, sys, glob, os
from playwright.async_api import async_playwright

root = sys.argv[1]
js = open(sys.argv[2]).read()


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()
exe = glob.glob(os.path.expanduser("~/Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell"))[-1]


async def main():
    async with async_playwright() as q:
        b = await q.chromium.launch(executable_path=exe, args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-webgpu"])
        p = await b.new_page(viewport=dict(width=700, height=430))
        p.on("pageerror", lambda e: print("PAGEERR", e))
        await p.goto(f"http://127.0.0.1:{srv.server_port}/")
        await p.wait_for_function("window.__o", timeout=25000)
        print(await p.evaluate(js))
        await b.close()


asyncio.run(asyncio.wait_for(main(), 50))
