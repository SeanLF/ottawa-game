import base64
import json
import pathlib
import subprocess
import sys

from playwright.sync_api import sync_playwright

here = pathlib.Path(__file__).resolve().parent
mode, port, out = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3])
kinds = (
    sys.argv[4].split(",")
    if len(sys.argv) > 4 and mode != "bush"
    else ["maple", "oak", "linden", "locust", "elm", "birch", "spruce", "willow", "bloom"]
)
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True,
        executable_path=str(
            pathlib.Path.home()
            / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
        ),
        args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
    )
    g = b.new_page(viewport={"width": 1800, "height": 1240})
    g.on(
        "console",
        lambda m: print(m.type, m.text[:300]) if m.type in ("error", "warning") and "GPU stall" not in m.text else None,
    )
    g.on("pageerror", lambda e: print("ERROR", str(e)[:600]))
    g.goto(f"http://127.0.0.1:{port}/src/place/nature/plants/bake.html")
    g.wait_for_selector("body[data-ready]", state="attached", timeout=60000)
    if mode == "show":
        for part in ("near", "middle"):
            print(part, g.evaluate("([k, p]) => show(k, p)", [kinds, part]))
            g.screenshot(path=f"{out}-{part}.png")
    elif mode == "bush":
        d = g.evaluate("() => bush()")
        (raw := pathlib.Path(sys.argv[4]) / "bush.glb").write_bytes(base64.b64decode(d["glb"]))
        subprocess.run(["node", here / "bake-packed-model.ts", raw, out / "bush.glb"], check=True)
        print(d["shape"], d["tris"])
    else:
        raw = pathlib.Path(sys.argv[5])
        for name in ("oak", "birch", "pine", "willow"):
            for part in ("color", "normal"):
                if name in ("birch", "pine"):
                    (out / f"bark-{name}-{part}.webp").write_bytes((here / f"raw/bark-{name}-{part}.webp").read_bytes())
                    continue
                subprocess.run(
                    [
                        "cwebp",
                        "-quiet",
                        "-q",
                        "80",
                        "-resize",
                        "512",
                        "512",
                        f"{here}/../../../../node_modules/@dgreenheck/ez-tree/src/lib/assets/bark/{name}_{part}_1k.jpg",
                        "-o",
                        f"{out}/bark-{name}-{part}.webp",
                    ],
                    check=True,
                )
        (raw / "twigs.png").write_bytes(base64.b64decode(g.evaluate("() => winter()")))
        subprocess.run(["cwebp", "-quiet", "-q", "85", raw / "twigs.png", "-o", out / "twigs.webp"], check=True)
        shapes = {}
        for kind in kinds:
            d = g.evaluate("(k) => bake(k)", kind)
            for name, tail in (
                ("glb", "glb"),
                ("leaf", "leaf.png"),
                ("bare", "bare.png"),
                ("clump", "clump.png"),
                ("clumpBare", "clumpBare.png"),
                ("page", "page.png"),
                ("way", "way.png"),
                ("winter", "winter.png"),
            ):
                (raw / f"{kind}.{tail}").write_bytes(base64.b64decode(d[name]))
            for colour, bare, name in (("leaf", "bare", "leaf"), ("clump", "clumpBare", "clump")):
                subprocess.run(
                    [
                        "ffmpeg",
                        "-v",
                        "error",
                        "-y",
                        "-i",
                        raw / f"{kind}.{colour}.png",
                        "-i",
                        raw / f"{kind}.{bare}.png",
                        "-filter_complex",
                        "[0]format=rgb24[c];[1]format=gray[a];[c][a]alphamerge",
                        "-frames:v",
                        "1",
                        raw / f"{kind}.png",
                    ],
                    check=True,
                )
                subprocess.run(
                    ["cwebp", "-quiet", "-exact", "-q", "86", raw / f"{kind}.png", "-o", out / f"{kind}-{name}.webp"],
                    check=True,
                )
            subprocess.run(
                ["cwebp", "-quiet", "-q", "84", raw / f"{kind}.page.png", "-o", out / f"{kind}-page.webp"], check=True
            )
            subprocess.run(
                ["cwebp", "-quiet", "-q", "90", raw / f"{kind}.way.png", "-o", out / f"{kind}-way.webp"], check=True
            )
            subprocess.run(
                ["cwebp", "-quiet", "-q", "80", raw / f"{kind}.winter.png", "-o", out / f"{kind}-winter.webp"],
                check=True,
            )
            subprocess.run(
                ["node", here / "bake-packed-model.ts", raw / f"{kind}.glb", out / f"{kind}.glb"], check=True
            )
            shapes[kind] = d["shape"]
            print(kind, d["shape"], d["tris"])
        (out / "shapes.json").write_text(json.dumps(shapes))
    b.close()
