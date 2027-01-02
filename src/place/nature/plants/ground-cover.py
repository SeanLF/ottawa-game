import base64
import json
import pathlib
import subprocess
import sys
import urllib.request

from playwright.sync_api import sync_playwright

MODELS = [
    "fern_02",
    "grass_medium_01",
    "grass_medium_02",
    "celandine_01",
    "dandelion_01",
    "periwinkle_plant",
    "weed_plant_02",
    "shrub_03",
    "nettle_plant",
    "flower_gazania",
]
mode, port, raw, out = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3]), pathlib.Path(sys.argv[4])
picked, needed = (v.split(",") if v else [] for v in (sys.argv[5:7] + ["", ""])[:2])


def get(url):
    return urllib.request.urlopen(
        urllib.request.Request(url, headers={"User-Agent": "map-sketch/1.0"}), timeout=90
    ).read()


for m in needed or MODELS:
    home = raw / m
    if (home / f"{m}.webp").exists():
        continue
    (home / "textures").mkdir(parents=True, exist_ok=True)
    files = json.loads(get(f"https://api.polyhaven.com/files/{m}"))
    whole = files["gltf"]["1k"]["gltf"]
    (home / f"{m}.gltf").write_bytes(get(whole["url"]))
    for name, one in whole["include"].items():
        if name.endswith(".bin"):
            (home / name).write_bytes(get(one["url"]))
    for kind in ("Diffuse", "Alpha", "opacity"):
        if kind in files:
            (home / f"{kind.lower()}.png").write_bytes(get(files[kind]["1k"]["png"]["url"]))
    bare = home / ("alpha.png" if "Alpha" in files else "opacity.png")
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-i",
            home / "diffuse.png",
            "-i",
            bare,
            "-filter_complex",
            "[0]format=rgb24[c];[1]format=gray[a];[c][a]alphamerge",
            "-frames:v",
            "1",
            home / "both.png",
        ],
        check=True,
    )
    subprocess.run(["cwebp", "-quiet", "-exact", "-q", "88", home / "both.png", "-o", home / f"{m}.webp"], check=True)


def serve(route):
    path = raw / route.request.url.split("/low-raw/")[1].split("?")[0]
    route.fulfill(path=path) if path.is_file() else route.fulfill(
        status=200,
        content_type="image/png",
        body=base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        ),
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
    g.route("**/low-raw/**", serve)
    g.goto(f"http://127.0.0.1:{port}/src/place/nature/plants/ground-cover.html")
    g.wait_for_selector("body[data-ready]", state="attached", timeout=60000)
    if mode == "show":
        print(g.evaluate("(m) => show(m)", picked or MODELS))
        g.screenshot(path=str(out))
    else:
        here = pathlib.Path(__file__).resolve().parent
        for kind in picked or g.evaluate("() => ALL"):
            d = g.evaluate("(k) => bake(k)", kind)
            (raw / f"{kind}.glb").write_bytes(base64.b64decode(d["glb"]))
            subprocess.run(
                ["node", here / "bake-packed-model.ts", raw / f"{kind}.glb", out / f"{kind}.glb"], check=True
            )
            for name in () if kind in ("turf", "core") else ("page", "cards"):
                for part, data in zip(("colour", "bare"), d[name]):
                    (raw / f"{kind}-{name}-{part}.png").write_bytes(base64.b64decode(data))
                subprocess.run(
                    [
                        "ffmpeg",
                        "-v",
                        "error",
                        "-y",
                        "-i",
                        raw / f"{kind}-{name}-colour.png",
                        "-i",
                        raw / f"{kind}-{name}-bare.png",
                        "-filter_complex",
                        "[0]format=rgb24[c];[1]format=gray[a];[c][a]alphamerge",
                        "-frames:v",
                        "1",
                        raw / f"{kind}-{name}.png",
                    ],
                    check=True,
                )
                subprocess.run(
                    [
                        "cwebp",
                        "-quiet",
                        "-exact",
                        "-q",
                        "86",
                        *(("-resize", "512", "256") if (kind, name) == ("tulip", "page") else ()),
                        raw / f"{kind}-{name}.png",
                        "-o",
                        out / f"{kind}-{name}.webp",
                    ],
                    check=True,
                )
            print(kind, d["tris"], round(d["top"], 2))
    b.close()
