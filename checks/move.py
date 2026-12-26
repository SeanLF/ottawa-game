"""Made-up games only. Build home with --outDir .move-home, then build and pack PUBLIC=1.
Serve with node open/serve.ts 8396. Run with the offline uv invocation used by checks/page.py.
"""
import json, os, re, sys
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright
import page as P

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / ".scratch" / "move"
OUT.mkdir(parents=True, exist_ok=True)
BASE = "http://127.0.0.1:8396"
SEED = {"world": json.dumps({"month": 7, "hour": 12, "now": False, "crime": True, "who": "Male_Adult_08"}), "ease": json.dumps({"size": 1.1, "tongue": "en", "music": 0}), "welcomed": "1", "skills": '{"points":{"running":50}}', "feats": '{"won":{"made-up":10},"had":{"walking":{"n":4,"sum":9,"kinds":["a"]}}}', "favourites": '["resonance","night-owl"]', "station": "live", "on air": "home-radio", "note for later": '{"draft":"A made-up note","pin":null,"again":false}', "sent notes": "[]"}
INIT = """values => { for (const [k,v] of Object.entries(values)) localStorage.setItem(k,v); sessionStorage.setItem('me', JSON.stringify({x:-152,y:333,look:2.36,tilt:.12,lift:0,dream:0,indoors:null})); }"""

def seed(context, values=SEED):
    context.add_init_script("if (!sessionStorage.getItem('move-fixture')) { (" + INIT + ")(" + json.dumps(values) + "); sessionStorage.setItem('move-fixture','1'); }")

def ready(g):
    print("Opening public fixture", flush=True)
    g.goto(BASE + "/?lean", wait_until="domcontentloaded")
    g.wait_for_function("() => performance.getEntriesByName('open').length > 0", timeout=60000)
    g.wait_for_timeout(800)
    print("Public fixture ready", flush=True)

def menu(g):
    g.keyboard.press("KeyI")
    g.get_by_role("tab", name="Game", exact=True).click()
    g.get_by_role("button", name=re.compile("^Copy my game")).wait_for()
    print("Game menu ready", flush=True)

def home_files(route):
    path = unquote(urlparse(route.request.url).path)
    root = ROOT / (".move-home" if path == "/" or path.startswith("/assets/") else "dist-public")
    if path == "/": path = "/index.html"
    if path in ("/bridges", "/stairs", "/under", "/through", "/names", "/kinds", "/walks", "/indoor", "/drives", "/frame", "/faces"):
        path = "/data" + path + ".json"
    if re.fullmatch(r"/(tile|air)/-?\d+/-?\d+", path): path += ".json" if path.startswith("/tile") else ".jpg"
    file = (root / path.lstrip("/")).resolve()
    if file.is_relative_to(root.resolve()) and file.is_file(): route.fulfill(path=str(file))
    elif path.startswith("/city"): route.fulfill(status=200, content_type="text/event-stream", body="")
    else: route.fulfill(status=404, body="No made-up data here.")

print("Waiting for browser slot", flush=True)
held = P.slot(False)
print("Browser slot acquired", flush=True)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, executable_path=P.SHELL, args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            c = b.new_context(viewport={"width":1280,"height":720}, permissions=["clipboard-read","clipboard-write"])
            seed(c)
            g = c.new_page()
            g.on("pageerror", lambda e: print("PAGE", str(e), flush=True))
            ready(g)
            menu(g)
            g.get_by_role("button", name=re.compile("^Copy my game")).click()
            print("Copy chosen", flush=True)
            g.wait_for_function("() => document.body.innerText.includes('Your game is copied.')")
            zero = g.evaluate("navigator.clipboard.readText()")
            for n in range(12):
                g.get_by_role("button", name=re.compile(r"^(Save|Saved) Save your")).click()
                g.wait_for_timeout(120)
                print("Saved", n + 1, flush=True)
            g.get_by_role("button", name=re.compile("^Copy my game")).click()
            g.wait_for_timeout(800)
            twelve = g.evaluate("navigator.clipboard.readText()")
            assert twelve != zero and twelve.startswith("ottawa1:")
            print("TEXT SIZES", {"zero_saves":len(zero), "twelve_saves":len(twelve)}, flush=True)
            g.get_by_role("button", name="Paste a game", exact=False).filter(has_text="See what comes").click()
            with g.expect_download() as downloaded:
                g.get_by_role("button", name="Download my game", exact=True).click()
            downloaded.value.save_as(str(OUT / "game.txt"))
            assert (OUT / "game.txt").read_text().startswith("ottawa1:")
            c.close()

            target = {**SEED, "world":'{"month":1,"crime":false,"who":"Male_Adult_08"}', "skills":'{"points":{"running":100}}', "feats":'{"won":{"destination":20},"had":{"walking":{"n":2,"sum":3,"kinds":["b"]}}}', "note for later":'{"draft":"Destination note","pin":null,"again":false}'}
            d = b.new_context(viewport={"width":1280,"height":720}, has_touch=True, permissions=["clipboard-read","clipboard-write"])
            d.add_init_script(P.PAD)
            seed(d, target)
            g = d.new_page()
            ready(g); menu(g)
            g.get_by_role("button", name="Paste a game", exact=False).filter(has_text="See what comes").click()
            g.evaluate("text => navigator.clipboard.writeText(text)", twelve)
            field = g.get_by_role("textbox", name="Paste a game", exact=True)
            field.focus(); field.press("ControlOrMeta+V")
            g.get_by_role("button", name="Replace my game", exact=True).wait_for()
            assert g.evaluate("JSON.parse(localStorage.world).month") == 1
            assert g.get_by_text("Some favourite songs are not available here.", exact=True).is_visible()
            g.get_by_role("button", name="Paste a game", exact=True).focus()
            g.keyboard.press("ArrowDown")
            assert g.evaluate("document.activeElement.textContent") == "Copy my game"
            g.evaluate("pad.buttons[13] = {pressed:true,value:1}")
            g.wait_for_timeout(180)
            g.evaluate("pad.buttons[13] = {pressed:false,value:0}")
            g.wait_for_timeout(100)
            assert g.evaluate("document.activeElement.tagName") == "TEXTAREA"
            g.get_by_role("button", name="Replace my game", exact=True).scroll_into_view_if_needed()
            g.screenshot(path=str(OUT / "preview-1280x720.png"))
            g.set_viewport_size({"width":390,"height":844})
            g.get_by_role("button", name="Replace my game", exact=True).scroll_into_view_if_needed()
            assert g.evaluate("document.documentElement.scrollWidth <= innerWidth")
            g.screenshot(path=str(OUT / "preview-390x844.png"))
            g.get_by_role("button", name="Replace my game", exact=True).focus()
            g.evaluate("pad.buttons[0] = {pressed:true,value:1}")
            g.wait_for_timeout(400)
            g.wait_for_load_state("domcontentloaded")
            g.wait_for_function("() => performance.getEntriesByName('open').length > 0", timeout=60000)
            assert g.evaluate("JSON.parse(localStorage.world).month") == 7
            assert g.evaluate("JSON.parse(localStorage.skills).points.running") == 100
            assert g.evaluate("JSON.parse(localStorage.feats).had.walking.n") == 4
            assert g.evaluate("Object.keys(JSON.parse(localStorage.feats).won).sort()") == ["destination", "made-up"]
            assert g.evaluate("JSON.parse(localStorage['note for later']).draft") == "Destination note"
            assert g.evaluate("JSON.parse(JSON.parse(localStorage.saves).find(s => s.id === 'auto').kept.world).month") == 1
            menu(g)
            g.get_by_role("button", name="Saved in this browser", exact=False).tap()
            g.screenshot(path=str(OUT / "stored-390x844.png"))
            progress = g.locator("section").filter(has=g.get_by_role("heading", name="Your progress", exact=True))
            progress.get_by_role("button", name="Delete", exact=True).tap()
            assert g.evaluate("localStorage.feats !== undefined")
            progress.get_by_role("button", name="Delete and restart", exact=True).tap()
            g.wait_for_load_state("domcontentloaded")
            g.wait_for_function("() => performance.getEntriesByName('open').length > 0", timeout=60000)
            assert g.evaluate("!JSON.parse(localStorage.getItem('feats') || '{}').won?.['made-up']")
            d.close()

            # A separate, insecure origin serves the actual build made without PUBLIC.
            h = b.new_context(viewport={"width":1280,"height":720})
            seed(h)
            h.route("http://home.invalid/**", home_files)
            g = h.new_page()
            g.goto("http://home.invalid/?lean", wait_until="domcontentloaded")
            g.wait_for_function("() => performance.getEntriesByName('open').length > 0", timeout=60000)
            assert not g.evaluate("isSecureContext")
            assert not g.evaluate("!!navigator.clipboard")
            menu(g)
            g.get_by_role("button", name=re.compile("^Copy my game")).click()
            manual = g.get_by_role("textbox", name="Copy this selected text.", exact=True)
            manual.wait_for()
            g.wait_for_function("() => { const e = document.activeElement; return e?.tagName === 'TEXTAREA' && e.selectionEnd === e.value.length && e.value.startsWith('ottawa1:'); }")
            home = manual.input_value()
            g.screenshot(path=str(OUT / "home-manual-1280x720.png"))
            with g.expect_download() as downloaded:
                g.get_by_role("button", name="Download my game", exact=True).click()
            downloaded.value.save_as(str(OUT / "home-game.txt"))
            h.close()
            d = b.new_context(viewport={"width":1280,"height":720})
            seed(d, target)
            g = d.new_page(); ready(g); menu(g)
            g.get_by_role("button", name="Paste a game", exact=False).filter(has_text="See what comes").click()
            with g.expect_file_chooser() as chooser:
                g.get_by_role("button", name="Choose a game file", exact=True).click()
            chooser.value.set_files(str(OUT / "home-game.txt"))
            g.get_by_role("button", name="Replace my game", exact=True).wait_for()
            assert g.get_by_text("Some favourite songs are not available here.", exact=True).is_visible()
            g.get_by_role("button", name="Replace my game", exact=True).click()
            g.wait_for_load_state("domcontentloaded")
            g.wait_for_function("() => performance.getEntriesByName('open').length > 0", timeout=60000)
            assert g.evaluate("JSON.parse(localStorage.world).crime") is True
            assert g.evaluate("JSON.parse(localStorage.favourites)") == ["night-owl"]
            print("PASS public clipboard across contexts, file download and import, insecure home copy, home to public, automatic backup, joining, deletion, desktop and phone layouts", flush=True)
            d.close()
            f = b.new_context(viewport={"width":390,"height":844}, has_touch=True)
            seed(f, {**target, "ease":'{"size":1.1,"tongue":"fr","music":0}'})
            g = f.new_page(); ready(g)
            g.keyboard.press("KeyI"); g.get_by_role("tab", name="Partie", exact=True).click()
            g.get_by_role("button", name=re.compile("^Coller une partie")).tap()
            g.get_by_role("button", name="Télécharger ma partie", exact=True).wait_for()
            g.get_by_role("button", name="Choisir un fichier de partie", exact=True).wait_for()
            g.screenshot(path=str(OUT / "french-390x844.png"))
            print("PASS keyboard focus, controller navigation and apply, touch deletion, French", flush=True)
            f.close()
        except Exception:
            if not g.is_closed():
                print("VISIBLE", g.locator("body").inner_text()[-6000:], flush=True)
                g.screenshot(path=str(OUT / "failure.png"))
            raise
        finally:
            b.close()
finally:
    for f in held: f.close()
