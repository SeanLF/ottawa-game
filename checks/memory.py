"""The page stands for a minute in WebKit and must not grow: checks/memory.py PORT, against a built page (vite preview)."""
import os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright
WEBKIT = "/Users/sean/Library/Caches/ms-playwright/webkit-2405/pw_run.sh"
MAY_GROW, MAY_HOLD = 60, 3200
def table(): return {int(p): (int(u), c) for p, u, c in (l.split(None, 2) for l in subprocess.run(["ps", "-axo", "pid=,ppid=,command="], capture_output=True, text=True).stdout.splitlines())}
def ours(ps, pid):
    while pid > 1 and pid in ps:
        if pid == os.getpid(): return True
        pid = ps[pid][0]
    return False
def size(pid):
    t = subprocess.run(["footprint", "-f", "bytes", str(pid)], capture_output=True, text=True).stdout
    return [int(m[1]) >> 20 if (m := re.search(p, t, re.M)) else 0 for p in (r"Footprint: (\d+) B", r"^\s*(\d+) B .*WebKit Malloc$")]
bad = 0
def say(ok, what):
    global bad
    bad += not ok; print("ok  " if ok else "BAD ", what, flush=True)
with sync_playwright() as p:
    b = p.webkit.launch(headless=True, executable_path=WEBKIT); g = b.new_page(viewport={"width": 1440, "height": 810})
    g.goto(f"http://127.0.0.1:{sys.argv[1]}/?x=371&y=696&look=0&dream=0&sweep=12"); g.mouse.move(700, 400)
    try: g.wait_for_function("window.broom?.told().times >= 2", timeout=110000)
    except Exception: pass
    ps = table(); app = next(x for x, (_, c) in ps.items() if "MacOS/Playwright" in c and ours(ps, x))
    page = min(x for x, (_, c) in ps.items() if "WebKit.WebContent" in c and x > app and size(x)[0] > 500)
    rounds = g.evaluate("window.broom?.told().times ?? 0"); say(rounds >= 2, f"Safari collects when it is asked to, {rounds} times after loading")
    first = size(page); time.sleep(60); last = size(page); more = g.evaluate("window.broom?.told().times ?? 0") - rounds
    say(last[1] - first[1] < MAY_GROW, f"a minute of standing adds {last[1] - first[1]} MB, at most {MAY_GROW}; collected {more} times")
    say(last[0] < MAY_HOLD, f"the page holds {last[0]} MB, at most {MAY_HOLD}"); b.close()
sys.exit(bad)
