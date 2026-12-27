import base64
import os
import pathlib
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

from playwright.sync_api import sync_playwright

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
source, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
kinds = {
    ".js": "text/javascript",
    ".html": "text/html",
    ".ply": "application/octet-stream",
    ".wasm": "application/wasm",
}
PAGE = '<script type="importmap">{"imports":{"three":"/three/three.module.js","three/addons/":"/three/examples/jsm/","@sparkjsdev/spark":"/spark/spark.module.js"}}</script>'


class Serve(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        path = self.path.split("?")[0]
        bases = {
            "/three/": WORKSHOP / "web/node_modules/three" / ("build" if path.startswith("/three/three.") else ""),
            "/spark/": WORKSHOP / "page/node_modules/@sparkjsdev/spark/dist",
        }
        base = bases.get(path[:7])
        f = source if path == "/in.ply" else (base / path[7:].lstrip("/")).resolve() if base else None
        if self.headers.get("host") != f"127.0.0.1:{self.server.server_port}" or (
            base and not f.is_relative_to(base.resolve())
        ):
            f, path = None, ""
        body = PAGE.encode() if path == "/" else f.read_bytes() if f and f.is_file() else None
        self.send_response(200 if body is not None else 404)
        self.send_header(
            "content-type", "text/html" if path == "/" else kinds.get(f.suffix if f else "", "application/octet-stream")
        )
        self.send_header("content-length", str(len(body or b"")))
        self.end_headers()
        self.wfile.write(body or b"")


home = ThreadingHTTPServer(("127.0.0.1", 0), Serve)
Thread(target=home.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True,
        executable_path=str(
            pathlib.Path.home()
            / "Library/Caches/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-mac-arm64/chrome-headless-shell"
        ),
    )
    g = b.new_page()
    g.on("console", lambda m: print("!", m.text[:300]) if m.type == "error" else None)
    g.goto(f"http://127.0.0.1:{home.server_port}/")
    text = g.evaluate("""async () => {
        const { transcodeSpz } = await import("@sparkjsdev/spark");
        const fileBytes = new Uint8Array(await (await fetch("/in.ply")).arrayBuffer());
        const made = await transcodeSpz({ inputs: [{ fileBytes, fileType: "ply" }], maxSh: 0, fractionalBits: 10 });
        const url = await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(new Blob([made.fileBytes])); });
        return url.split(",")[1];
    }""")
    out.write_bytes(base64.b64decode(text))
    b.close()
print(source.stat().st_size, "->", out.stat().st_size)
