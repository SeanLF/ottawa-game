import json, pathlib, signal, sys
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve()
sys.path.insert(0, str(HERE.parent.parent / "people"))
from slots import slot
out, page = pathlib.Path(sys.argv[1]), sys.argv[2]
held = slot(pathlib.Path("/Users/sean/Developer/ottawa-3000/.work/splat"))
signal.alarm(88)
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, executable_path="/Users/sean/Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell", args=["--use-angle=metal", "--mute-audio"])
    g = b.new_page()
    g.on("pageerror", lambda e: print("ERROR", str(e)[:300]))
    g.goto(f"{page}/src/taking/capture.html")
    g.wait_for_function("() => !!window.capture", timeout=30000)
    for name in sys.argv[3:]:
        ride, *dream = name.split(" ")
        try: parts = g.evaluate("([ride, dream]) => capture(ride, dream)", [ride, bool(dream)])
        except Exception as e: print(name, "failed", str(e)[:400]); continue
        (out / f"{name.replace(' ', '-')}.json").write_text(json.dumps(parts))
        print(name, len(parts), "parts", sum(len(q["index"]) for q in parts) // 3, "triangles", [len(q["index"]) // 3 for q in parts][:12])
    b.close()
