import asyncio, http.server, threading, functools, sys, time, glob, os
from playwright.async_api import async_playwright


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a):
        pass


s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory="site3"))
threading.Thread(target=s.serve_forever, daemon=True).start()
exe = glob.glob(
    os.path.expanduser("~/Library/Caches/ms-playwright/chromium_headless_shell-1259/*/chrome-headless-shell")
)[0]
DS = float(os.environ.get("DS", "1"))
SH = dict(a.split("=", 1) for a in sys.argv[2:])
GL = sys.argv[1]


async def main():
    async with async_playwright() as q:
        b = await q.chromium.launch(
            executable_path=exe,
            args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-webgpu"],
        )
        w, h = (390, 844) if GL == "phone" else (1400, 860)
        p = await b.new_page(viewport=dict(width=w, height=h), device_scale_factor=DS)
        seen = set()

        def m(t):
            t = t[:420]
            if t not in seen and len(seen) < 14:
                seen.add(t)
                print("LOG", t)

        p.on("console", lambda c: c.type in ("error", "warning") and m(c.text))
        p.on("pageerror", lambda e: m("PAGEERR " + str(e)))
        t = time.time()
        await p.goto(f"http://127.0.0.1:{s.server_port}/" + ("#webgl" if GL == "webgl" else ""))
        try:
            await p.wait_for_function(
                "window.__o||document.querySelector('#load p')?.textContent.includes('could not')", timeout=20000
            )
            assert await p.evaluate("!!window.__o")
        except Exception:
            print("no start:", await p.inner_text("#load p"))
            await p.screenshot(path="s3-fail.png")
            return
        print("ready", round(time.time() - t, 1))
        await p.evaluate("__o.stop()")
        await p.wait_for_timeout(900)
        for n, js in SH.items():
            await p.evaluate(js)
            await p.wait_for_timeout(2600)
            f0 = await p.evaluate("__o.info.frames")
            await p.wait_for_timeout(1000)
            i = await p.evaluate("__o.info")
            print(n, "fps", i["frames"] - f0, i)
            await p.screenshot(path=f"s3-{n}.png")
        await b.close()


asyncio.run(asyncio.wait_for(main(), 85))
