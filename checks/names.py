import json
import os
import pathlib
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

from playwright.sync_api import sync_playwright

WEBKIT = str(pathlib.Path.home() / "Library/Caches/ms-playwright/webkit-2405/pw_run.sh")


def free():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


DOOR = free()
NOTE = [
    {
        "id": "w-check",
        "value": {
            "text": "a bench here",
            "x": 1,
            "y": 1,
            "z": 1,
            "on": "ground",
            "what": "",
            "street": "",
            "eye": {"x": 1, "y": 1, "look": 0, "tilt": 0, "lift": 0, "indoors": None},
            "world": "today",
            "month": 12,
            "hour": 12,
        },
        "jpeg": "data:image/jpeg;base64," + "A" * 1_000_000,
    }
]
KEPT = {
    "note for later": json.dumps({"draft": "half a thou", "pin": None, "again": False}),
    "unsent notes": json.dumps(NOTE),
}
ME = {"x": 60, "y": 30, "look": 1, "tilt": 0, "lift": 0, "dream": 0, "indoors": None}
STATE = """() => ({ name: location.hostname, build: document.querySelector('script[src*="/index-"]')?.src.split("n=")[1], hash: location.hash, draft: JSON.parse(localStorage.getItem("note for later") ?? "{}").draft, picture: JSON.parse(localStorage.getItem("unsent notes") ?? "[]")[0]?.jpeg.length, x: Math.round(JSON.parse(sessionStorage.getItem("me") ?? "{}").x), past: history.length })"""
home = tempfile.mkdtemp()
os.mkdir(home + "/models")
bad = 0
runs = []


def run(*a, **k):
    runs.append(subprocess.Popen(a, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, **k))
    return runs[-1]


def say(ok, what, more=""):
    global bad
    bad += not ok
    print("ok  " if ok else "BAD ", what, more, flush=True)


def post(path, body=None, origin=None):
    q = urllib.request.Request(
        base + path,
        data=body or b"",
        method="POST",
        headers={"content-type": "application/json", **({"origin": origin} if origin else {})},
    )
    try:
        with urllib.request.urlopen(q) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, ""


try:
    run(
        "node", "--no-warnings", "src/interface/app/notes-server.ts", home, home + "/models", str(DOOR)
    ).stdout.readline()
    port = (
        run("node", "checks/names.ts", sys.argv[1] if len(sys.argv) > 1 else "dist", str(DOOR))
        .stdout.readline()
        .strip()
    )
    base = f"http://127.0.0.1:{port}"
    get = lambda path: urllib.request.urlopen(base + path).read()
    good = {"v": 1, "here": 1, "me": ME, "kept": {}}
    code, text = post("/city/hand", json.dumps(good).encode())
    id = json.loads(text)["id"]
    say(post(f"/city/hand/{id}")[0] == 200 and post(f"/city/hand/{id}")[0] == 404, "an id works once")
    say(post("/city/hand", json.dumps({**good, "more": 1}).encode())[0] == 422, "an unknown key is refused")
    say(
        post("/city/hand", json.dumps({**good, "kept": {"world": "a" * 4_000_000}}).encode())[0] in (413, 422),
        "more than 4 MB is refused",
    )
    say(post("/city/hand", json.dumps(good).encode(), "http://example.com")[0] == 403, "another site is refused")
    say(not os.path.exists(home + "/log.jsonl"), "nothing of it is on disk")
    if "door" not in sys.argv:
        with sync_playwright() as p:
            b = p.webkit.launch(executable_path=WEBKIT)

            def fresh(query=""):
                get("/set/ok/0")
                g = b.new_context(viewport={"width": 960, "height": 540}).new_page()
                g.goto(base + "/before")
                g.evaluate(
                    "([kept, me]) => { for (const k in kept) localStorage.setItem(k, kept[k]); sessionStorage.setItem('me', JSON.stringify(me)); }",
                    [KEPT, ME],
                )
                g.goto(base + "/" + query)
                g.wait_for_timeout(2500)
                went = ["127.0.0.1"]

                def step(f):
                    name = f.url.split("/")[2].split(":")[0]
                    if f == g.main_frame and name != went[-1]:
                        went.append(name)

                g.on("framenavigated", step)
                return g, went

            def until(g, build, most=40):
                end = time.time() + most
                while time.time() < end:
                    try:
                        s = g.evaluate(STATE)
                        if s["build"] == str(build):
                            return s
                    except Exception:
                        pass
                    g.wait_for_timeout(250)
                return g.evaluate(STATE)

            whole = lambda s: (
                s["draft"] == "half a thou"
                and s["picture"] == len(NOTE[0]["jpeg"])
                and s["x"] == 60
                and s["hash"] == ""
            )
            g, went = fresh()
            was = g.evaluate(STATE)
            for k in range(1, 4):
                get(f"/set/ok/{k}")
                s = until(g, k)
                say(
                    s["build"] == str(k) and s["name"] == "127.0.0.1" and whole(s) and s["past"] == was["past"],
                    f"update {k}",
                    s,
                )
                g.wait_for_timeout(2500)
            g.go_back(wait_until="commit")
            g.wait_for_timeout(1500)
            say(g.url.endswith("/before"), "back leads past the old pages", g.url)
            g.context.close()
            g, went = fresh()
            kept = {**KEPT, "note for later": json.dumps({"draft": "from the old page", "pin": None, "again": False})}
            id = json.loads(post("/city/hand", json.dumps({"v": 1, "here": 9e12, "me": ME, "kept": kept}).encode())[1])[
                "id"
            ]
            g.goto(f"http://localhost:{port}/#hand={id}")
            g.wait_for_timeout(4000)
            s = g.evaluate(STATE)
            say(
                s["draft"] == "from the old page" and s["x"] == 60 and s["hash"] == "",
                "a page that still hands over arrives whole",
                s,
            )
            g.context.close()
            g, went = fresh("?still")
            get("/set/ok/1")
            g.wait_for_timeout(12000)
            s = g.evaluate(STATE)
            say(s["build"] == "0" and s["name"] == "127.0.0.1" and len(went) == 1, "a still page stays", s)
            g.context.close()
            b.close()
finally:
    for r in reversed(runs):
        r.terminate()
sys.exit(bad)
