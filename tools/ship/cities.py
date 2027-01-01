import re
import sys

from playwright.sync_api import sync_playwright

port = sys.argv[1]
which = sys.argv[2]
CITY = {
    "today": "style=today",
    "old": "style=old",
    "neon": "style=cyberpunk",
    "euro": "style=nordic",
    "solar": "dream=1",
}[which]
QUIET = re.compile(r"404|EventSource|Vertex attribute|shown before it was ready|AudioContext|Permissions")
seen = {}
with sync_playwright() as p:
    b = p.webkit.launch(headless=True)
    c = b.new_page(viewport={"width": 640, "height": 400})
    c.add_init_script(
        "navigator.getGamepads=()=>[];localStorage.setItem('quick',JSON.stringify(['bat','sword','lance','pistol','rifle','paintball','axe','fingergun']))"
    )

    def add(t, step):
        if not QUIET.search(t):
            seen.setdefault(re.sub(r"\d+", "N", t)[:220], step[0])

    step = ["start"]
    c.on("pageerror", lambda e: add("PAGE " + str(e), step))
    c.on("console", lambda m: add(m.type + " " + m.text, step) if m.type in ("error", "warning") else None)
    c.goto(f"http://127.0.0.1:{port}/?still&{CITY}&month=7&hour=13&weather=sun&camera=eyes&x=431&y=655", timeout=30000)
    c.wait_for_function("()=>window.lab&&!/The first time takes/.test(document.body.innerText)", timeout=40000)
    c.wait_for_timeout(1500)
    for k in "12345678":
        step[0] = "weapon " + k
        c.keyboard.press(k)
        c.wait_for_timeout(900)
        c.mouse.click(320, 200)
        c.wait_for_timeout(300)
    b.close()
bad = {t: s for t, s in seen.items() if not t.startswith("warning")}
for t, s in bad.items():
    print(which, "|", s, "|", t)
sys.exit(1 if bad else 0)
