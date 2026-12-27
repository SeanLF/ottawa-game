import functools
import hashlib
import json
import os
import queue
import re
import signal
import threading
import time
import traceback
from concurrent.futures import ProcessPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import bridges
import buses
import campus
import drives
import faces
import land
import names
import tile
import walks
import weather

import inside
import planes
import stairs
import through
import under

PAGE = land.HERE / "page"
RIDES = land.HERE / "rides"
ears = set()
lock = threading.Lock()
jobs = {}


def tell(kind, data):
    for q in list(ears):
        q.put(f"event: {kind}\ndata: {json.dumps(data)}\n\n".encode())


def ahead():
    if os.environ.get("PORT") != "8318":
        return  # only the live server prepares the whole city
    from concurrent.futures import ProcessPoolExecutor as E

    time.sleep(8)
    far = sorted(
        ((i, j) for i in range(-25, 25) for j in range(-25, 25)), key=lambda c: (c[0] + 0.5) ** 2 + (c[1] + 0.5) ** 2
    )
    todo = [c for c in far if not (land.HERE / f"cache/t34_{c[0]}_{c[1]}.json").exists()]
    with E(3, initializer=tied, initargs=(10,)) as p:
        for k in range(0, len(todo), 16):
            while jobs:
                time.sleep(0.5)
            for r in [p.submit(tile.build, *c) for c in todo[k : k + 16]]:
                try:
                    r.result()
                except Exception as e:
                    print("ahead", repr(e)[:200], flush=True)
    print("whole centre ready", flush=True)


def frame():
    import numpy as np

    E, _N = land.back.transform, land.to.transform
    o = E(land.MX, land.MY)
    a = E(land.MX + 1000, land.MY)
    b = E(land.MX, land.MY + 1000)
    m = np.array([[a[0] - o[0], b[0] - o[0]], [a[1] - o[1], b[1] - o[1]]]) / 1000
    return json.dumps(
        {"lng": o[0], "lat": o[1], "toLngLat": m.ravel().tolist(), "toLocal": np.linalg.inv(m).ravel().tolist()}
    ).encode()


HOMES = {"detached", "house", "terrace", "semidetached_house", "garage", "shed", "bungalow", "garages"}
CIVIC = {
    "church",
    "cathedral",
    "chapel",
    "university",
    "school",
    "civic",
    "public",
    "train_station",
    "government",
    "museum",
    "library",
    "college",
    "religious",
    "mosque",
    "synagogue",
    "monastery",
    "castle",
}


@functools.lru_cache(1)
def kinds():
    out = {}
    for own, _, q in land.world()[0]:
        c = q.get("class") or q.get("subtype") or ""
        k = 1 if c in HOMES else 5 if c in CIVIC else 6 if c in ("apartments", "residential", "dormitory") else 0
        if k:
            out[own] = k
    out.update(campus.kinds(land.world()[0], HOMES))
    return json.dumps(out, separators=(",", ":")).encode()


def footpaths():
    return walks.walks()[0]


def decks():
    return json.dumps(bridges.served(), separators=(",", ":")).encode()


SLOW = {
    "/walks": footpaths,
    "/bridges": decks,
    "/stairs": stairs.served,
    "/under": under.served,
    "/through": through.served,
    "/kinds": kinds,
    "/drives": drives.drives,
    "/indoor": inside.inside,
    "/names": names.names,
}


def same():
    h = hashlib.sha1()
    for f in sorted(land.HERE.glob("*.py")) + sorted(land.HERE.glob("*.json")):
        h.update(f.name.encode() + f.read_bytes())
    for f in sorted((land.HERE / "cache").glob("ov_*.geojson")) + sorted((land.HERE / "cache").glob("world*.json")):
        h.update(f"{f.name} {f.stat().st_size} {int(f.stat().st_mtime)}".encode())
    return h.hexdigest()[:12]


def make(p, f):
    if not f.exists():
        k = f.with_name(f"tmp_{f.name}_{os.getpid()}")
        k.write_bytes(SLOW[p]())
        os.replace(k, f)
    return f.read_bytes()


def tied(slow=0):
    if slow:
        os.nice(slow)

    def watch_parent():
        while os.getppid() != 1:
            time.sleep(2)
        os._exit(0)

    threading.Thread(target=watch_parent, daemon=True).start()


ready = {}


def once(p):
    with lock:
        if p not in ready or ready[p].done() and ready[p].exception():
            ready[p] = desk.submit(make, p, land.HERE / f"cache/made_{p[1:]}_{VERSION}.json")
    return ready[p].result()


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def out(self, d, kind, keep=False, code=200):
        mark = f'"{hashlib.blake2b(d, digest_size=9).hexdigest()}"' if keep else None
        same = keep and self.headers.get("If-None-Match") == mark
        self.send_response(304 if same else code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(0 if same else len(d)))
        self.send_header("Cache-Control", "no-cache" if keep else "no-store")
        if mark:
            self.send_header("ETag", mark)
        self.end_headers()
        self.wfile.write(b"" if same else d)

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        if self.path != "/perf" or not 0 < n < 20000:
            return self.out(b"no", "text/plain", code=404)
        try:
            d = json.loads(self.rfile.read(n))
        except ValueError:
            return self.out(b"no", "text/plain", code=400)
        f = land.HERE / "cache/perf.jsonl"
        if f.exists() and f.stat().st_size > 5e6:
            f.replace(land.HERE / "cache/perf_old.jsonl")
        with f.open("a") as o:
            o.write(json.dumps(d) + "\n")
        self.out(b"ok", "text/plain")

    def do_GET(self):
        try:
            p = self.path.split("?")[0]
            if p == "/":
                return self.out((PAGE / "index.html").read_bytes(), "text/html; charset=utf-8")
            if p == "/app.js":
                return self.out((PAGE / "app.js").read_bytes(), "text/javascript")
            if p == "/rides":
                return self.out(json.dumps([f.stem for f in RIDES.glob("*.json")]).encode(), "application/json")
            if m := re.fullmatch(r"/ride/([\w-]+)", p):
                return self.out((RIDES / f"{m[1]}.json").read_bytes(), "application/json")
            if m := re.fullmatch(r"/(tile|air)/(-?\d{1,3})/(-?\d{1,3})", p):
                k = m[1], int(m[2]), int(m[3])
                with lock:
                    if k not in jobs:
                        jobs[k] = pool.submit(tile.build if k[0] == "tile" else tile.air, k[1], k[2])
                try:
                    return self.out(
                        jobs[k].result(), "application/json" if k[0] == "tile" else "image/jpeg", k[0] == "air"
                    )
                finally:
                    jobs.pop(k, None)
            if m := re.fullmatch(r"/models/((?:kit/|folk/|rides/|shop/|far/|light/)?[\w.-]+)", p):
                return self.out(
                    (PAGE / "models" / m[1]).read_bytes(),
                    "application/json" if m[1].endswith("json") else "model/gltf-binary",
                    m[1].endswith("glb"),
                )
            if p == "/frame":
                return self.out(frame(), "application/json")
            if p in SLOW:
                return self.out(once(p), "application/json", p not in ("/bridges", "/names"))
            if p == "/faces":
                return self.out(faces.faces(), "application/json")
            if m := re.fullmatch(r"/face/([\w-]+\.webp)", p):
                return self.out((faces.HOME / m[1]).read_bytes(), "image/webp", True)
            if p == "/buses":
                return self.out(buses.buses(), "application/json")
            if p == "/live":
                return self.out(buses.live(), "application/json")
            if p == "/planes":
                return self.out(planes.planes(), "application/json")
            if p == "/weather":
                return self.out(weather.weather(), "application/json")
            if p == "/news":
                q = queue.Queue()
                ears.add(q)
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Connection", "close")
                self.end_headers()
                self.wfile.write(b"retry: 700\nevent: build\ndata: %d\n\n" % made())
                self.wfile.flush()
                try:
                    while True:
                        try:
                            d = q.get(timeout=10)
                        except queue.Empty:
                            d = b": here\n\n"
                        self.wfile.write(d)
                        self.wfile.flush()
                finally:
                    ears.discard(q)
            self.out(b"no", "text/plain", code=404)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception:
            traceback.print_exc()
            try:
                self.out(b"failed", "text/plain", code=500)
            except OSError:
                pass


BUILD = land.ROOT / "web/dist/index.html"
made = lambda: int(BUILD.stat().st_mtime) if BUILD.exists() else 0


def watch():
    page = BUILD
    old = page.stat().st_mtime if page.exists() else 0
    while True:
        time.sleep(1)
        now = page.stat().st_mtime if page.exists() else old
        if now != old:
            old = now
            time.sleep(0.5)
            for q in list(ears):
                q.put(b"event: fresh\ndata: 1\n\n")


if __name__ == "__main__":
    VERSION = same()
    land.world()
    pool = ProcessPoolExecutor(int(os.environ.get("HANDS", "5")), initializer=tied)
    desk = ProcessPoolExecutor(2, initializer=tied)
    threading.Thread(target=watch, daemon=True).start()
    [threading.Thread(target=ahead, daemon=True).start() for _ in range(os.environ.get("AHEAD", "1") == "1")]
    early = [threading.Thread(target=once, args=(p,), daemon=True) for p in SLOW]
    [t.start() for t in early]
    if ready_file := os.environ.get("READY"):
        [t.join() for t in early]  # another server still answers: take over only when nothing is left to compute
    ThreadingHTTPServer.request_queue_size = 256
    ThreadingHTTPServer.allow_reuse_port = True
    print("computed", flush=True)
    for tries in range(600):
        try:
            server = ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", "8317"))), H)
            break
        except OSError:  # held by a server that does not share the port
            if tries == 599:
                raise
            time.sleep(0.1)
    signal.signal(signal.SIGTERM, lambda *_: threading.Thread(target=server.shutdown, daemon=True).start())
    if ready_file:
        open(ready_file, "w").close()
    print("up", flush=True)
    server.serve_forever()
    server.server_close()
    time.sleep(3)
    os._exit(0)  # whoever is being served gets the rest of the answer
