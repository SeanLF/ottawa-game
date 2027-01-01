"""shadermem.py <base> <query>...: opens each query in turn, headless, phone settings, and prints shader text, time to open and the memory of page and graphics process 12 s after opening (MB footprint), and the highest of the page. WebKit is told 8 GB of RAM, as the phone has: else it lets garbage grow past 2 GB"""

import os
import re
import subprocess
import sys
import threading
import time

from playwright.sync_api import sync_playwright

HOOK = "(()=>{const s=self.__sh=[0,0];const P=GPUDevice.prototype,m=P.createShaderModule;P.createShaderModule=function(d){s[0]++;s[1]+=d.code.length;return m.call(this,d)};Object.defineProperty(Navigator.prototype,'maxTouchPoints',{get:()=>5})})()"


def kids():
    return {
        int(l.split()[0]): ("gpu" if ".GPU" in l else "page")
        for l in subprocess.run(["ps", "-Ao", "pid,command"], capture_output=True, text=True).stdout.splitlines()[1:]
        if "ms-playwright" in l and (".GPU" in l or ".WebContent" in l)
    }


def foot(pid):
    t = subprocess.run(["footprint", "-p", str(pid)], capture_output=True, text=True).stdout
    m = re.search(r"Footprint: ([\d.]+) (KB|MB|GB)", t)
    return round(float(m[1]) * {"KB": 0.001, "MB": 1, "GB": 1024}[m[2]]) if m else None


base = sys.argv[1]
with sync_playwright() as p:
    for q in sys.argv[2:]:
        before = set(kids())
        b = p.webkit.launch(headless=True, env={**os.environ, "__XPC_JSC_forceRAMSize": "8589934592"})
        g = b.new_context(
            **{k: v for k, v in p.devices["iPhone 15 Pro landscape"].items() if k != "default_browser_type"}
        ).new_page()
        peak = []
        stop = []

        def watch():
            while not stop:
                for i, k in kids().items():
                    if i not in before and k == "page":
                        peak.append((foot(i) or 0, round(time.time() - t0, 1)))
                time.sleep(0.3)

        t0 = time.time()
        eye = threading.Thread(target=watch, daemon=True)
        eye.start()
        bad = []
        g.on("pageerror", lambda e: bad.append(str(e)[:120]))
        g.add_init_script(HOOK)
        g.goto(base + q, wait_until="commit")
        try:
            g.locator("[data-welcome] button").last.click(timeout=15000)
        except Exception:
            pass
        g.wait_for_function("performance.getEntriesByName('open').length>0", timeout=45000)
        t = g.evaluate("performance.getEntriesByName('open')[0].startTime")
        g.wait_for_timeout(9000)
        n, size = g.evaluate("__sh")
        mem = sorted((k, foot(i)) for i, k in kids().items() if i not in before)
        fps = g.evaluate(
            "new Promise(d=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t>3000?d(Math.round(3000/n*10)/10):requestAnimationFrame(f)};f()})"
        )
        stop.append(1)
        eye.join()
        print(
            f"{time.strftime('%T')} {q[-24:]:24} shaders {n}, text {size / 1e6:.1f} MB, open {t / 1000:.1f} s, {mem}, {fps} ms a frame, page most {max(peak)} s, errors {bad[:2]}",
            flush=True,
        )
        b.close()
