import pathlib
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright

url = sys.argv[1]
secs = int(sys.argv[2])


def pids():
    return [
        (l.split()[0], l)
        for l in subprocess.run(["ps", "-axo", "pid,command"], capture_output=True, text=True).stdout.splitlines()
        if "webkit-2405" in l and ("WebContent" in l or "GPU" in l)
    ]


def foot(p):
    return subprocess.run(["footprint", "-p", p], capture_output=True, text=True).stdout.splitlines()


def tot():
    return " | ".join(
        ("GPU " if "GPU" in l else "page ")
        + next((q.split("Footprint:")[1].split("(")[0].strip() for q in foot(p) if "Footprint:" in q), "?")
        for p, l in pids()
    )


with sync_playwright() as p:
    b = p.webkit.launch(
        headless=True, executable_path=str(pathlib.Path.home() / "Library/Caches/ms-playwright/webkit-2405/pw_run.sh")
    )
    c = b.new_context(viewport={"width": 1180, "height": 820}, device_scale_factor=1)
    g = c.new_page()
    t = time.time()
    g.goto(url, wait_until="domcontentloaded")
    g.wait_for_function("document.documentElement.dataset.open!==undefined", timeout=60000)
    print("open", round(time.time() - t, 1), tot(), flush=True)
    for k in range(secs // 8):
        g.wait_for_timeout(7000)
        print(
            round(time.time() - t),
            tot(),
            g.evaluate(
                "window.lab?[lab.renderer.info.memory.geometries,lab.renderer.info.memory.textures,lab.renderer.info.programs.length]:0"
            ),
            flush=True,
        )
    for q, l in pids():
        print("GPU" if "GPU" in l else "page")
        print("\n".join(foot(q)[4:22]))
    b.close()
