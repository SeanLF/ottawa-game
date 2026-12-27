import os, re, shutil, sys, tempfile, threading, time
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib import error, request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from page import PAD, SHELL, picture, slot
from playwright.sync_api import sync_playwright

BACK, bad, served = os.environ.get("PAGE", "http://127.0.0.1:8332"), [], {"new": False}
PLACE = "/?month=7&hour=13&dream=0&x=10&y=8&look=-2.61"


class Front(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def send(self, code, kind, body):
        self.send_response(code)
        self.send_header("content-type", kind)
        self.send_header("cache-control", "no-store")
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        try:
            if self.path.split("?")[0] in ("/news", "/city/news"):
                self.send(204, "text/plain", b"")
                return
            with request.urlopen(BACK + re.sub(r"(/assets/index-[\w-]+?)NEW\.", r"\1.", self.path)) as r:
                body, kind = r.read(), r.headers.get("content-type", "")
            if self.path.split("?")[0] == "/" and served["new"]:
                body = re.sub(rb"(/assets/index-[\w-]+)\.js", rb"\1NEW.js", body)
            self.send(200, kind, body)
        except error.HTTPError as e:
            self.send(e.code, "text/plain", b"")
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_POST(self):
        self.rfile.read(int(self.headers.get("content-length", 0)))
        self.send(204, "text/plain", b"")


def check(says, ok, found=""):
    print("ok  " if ok else "BAD ", says, "" if ok else found, flush=True)
    if not ok:
        bad.append(says)


server = ThreadingHTTPServer(("127.0.0.1", 0), Front)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
held = slot(False)
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True, executable_path=SHELL, args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
    )

    def fresh(pad=False, seen="visible", clock=False):
        served["new"] = False
        g = b.new_page(viewport={"width": 1000, "height": 640})
        g.add_init_script(PAD if pad else "navigator.getGamepads = () => [];")
        g.goto(base + PLACE, wait_until="domcontentloaded")
        g.wait_for_function("() => Number(document.body.dataset.tiles) >= 12", timeout=90000)
        g.evaluate("window.mine = 1")
        g.mouse.move(400, 500)
        g.mouse.move(420, 520)
        served["new"] = True
        return g

    old, pill = (lambda g: g.evaluate("window.mine ?? 0") == 1), (lambda g: g.get_by_role("button", name="New version"))

    def gone(g, seconds):
        end = time.time() + seconds
        while time.time() < end:
            try:
                if not old(g):
                    return True
            except Exception:
                pass
            g.wait_for_timeout(250)
        return False

    g = fresh()
    pill(g).wait_for(timeout=15000)
    check("while he is there the page stays, and a pill says so", old(g))
    print(picture(g, "newer-pill"))
    check("the pill takes no focus", g.evaluate("document.activeElement === document.body"))
    box = pill(g).bounding_box()
    check("and lies in the corner", box["x"] > 800 and box["y"] < 120, box)
    g.keyboard.press("/")
    g.wait_for_timeout(400)
    g.keyboard.type("uuu")
    g.wait_for_timeout(500)
    check("typing its letter in the search does nothing", old(g) and pill(g).count() == 0, pill(g).count())
    g.keyboard.press("Escape")
    g.keyboard.press("Escape")
    g.wait_for_timeout(500)
    g.keyboard.press("f")
    g.wait_for_timeout(600)
    g.keyboard.type("u u")
    g.wait_for_timeout(500)
    check("nor in a note", old(g) and pill(g).count() == 0)
    g.keyboard.press("Escape")
    g.wait_for_timeout(500)
    check("then it is there again", pill(g).is_visible())
    g.keyboard.press("u")
    check("its key loads the new version at once", gone(g, 4))
    g.close()
    g = fresh()
    pill(g).wait_for(timeout=15000)
    pill(g).click()
    check("so does a click", gone(g, 4))
    g.close()
    g = fresh(pad=True)
    g.evaluate("pad.buttons[7] = { pressed: true, value: 1 }")
    g.wait_for_timeout(300)
    g.evaluate("pad.buttons[7] = { pressed: false, value: 0 }")
    pill(g).wait_for(timeout=15000)
    g.wait_for_timeout(300)
    print(picture(g, "newer-pad"))
    check("the page stays with a controller", old(g))
    g.evaluate("pad.buttons[5] = { pressed: true, value: 1 }")
    check("and its button loads the new version", gone(g, 4))
    g.close()
    g = fresh()
    pill(g).wait_for(timeout=15000)
    g.evaluate(
        "Object.defineProperty(document, 'hidden', { get: () => true }); dispatchEvent(new Event('visibilitychange'))"
    )
    check("a hidden tab moves on by itself", gone(g, 8))
    g.close()
    g = fresh()
    start = time.time()
    check("after 60 quiet seconds the page is still there", not gone(g, 60))
    check("after 90 it moves on by itself", gone(g, 45), round(time.time() - start))
    print("     moved on after", round(time.time() - start), "s")
    g.close()
    b.close()
server.shutdown()
for f in held:
    f.close()
sys.exit(len(bad))
