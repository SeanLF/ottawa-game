import argparse
import collections
import json
import re
import statistics
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

import page as P

parser = argparse.ArgumentParser()
parser.add_argument("run", nargs="?", default="visit")
parser.add_argument("--place", choices=("slater", "hill"), default="slater")
parser.add_argument("--detail", choices=("baseline", "automatic", "low", "medium", "high", "lean"), default="baseline")
parser.add_argument("--plain-binary", action="store_true")
args = parser.parse_args()
root = Path(__file__).resolve().parent.parent
out = root / ".scratch" / "first-visit" / args.run / args.place / args.detail
out.mkdir(parents=True, exist_ok=True)
query = "x=10&y=8&look=-2.61&dream=0&month=7&hour=13" if args.place == "slater" else ""
if args.detail == "lean":
    query = "&".join(filter(None, (query, "lean")))
held = P.slot(False)
with sync_playwright() as p:
    b = p.chromium.launch(
        headless=True, executable_path=P.SHELL, args=["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"]
    )
    g = b.new_page(viewport={"width": 1280, "height": 720})
    if args.detail not in ("baseline", "lean"):
        g.add_init_script(f'localStorage.setItem("ease", JSON.stringify({{detail: "{args.detail}"}}))')
    session = g.context.new_cdp_session(g)
    session.send("Network.enable")
    if args.plain_binary:
        session.send("Network.setBlockedURLs", {"urls": ["http://127.0.0.1:8398/data/binary-gzip.json"]})
    requests = {}
    session.on(
        "Network.requestWillBeSent",
        lambda e: (
            requests.update({e["requestId"]: [e["request"]["url"], 0]})
            if e["request"]["url"].startswith("http://127.0.0.1:8398/")
            else None
        ),
    )
    session.on(
        "Network.dataReceived",
        lambda e: (
            requests[e["requestId"]].__setitem__(1, requests[e["requestId"]][1] + e["encodedDataLength"])
            if e["requestId"] in requests
            else None
        ),
    )
    session.on(
        "Network.loadingFinished",
        lambda e: (
            requests[e["requestId"]].__setitem__(1, e["encodedDataLength"]) if e["requestId"] in requests else None
        ),
    )
    g.on("pageerror", lambda error: print(f"PAGE {error}", flush=True))
    g.on("console", lambda m: print(m.text, flush=True) if m.text.startswith("opened without") else None)
    g.add_init_script("""(() => {
      const frames = window.framesBeforeVisit = [];
      let last;
      function frame(now) {
        if (last !== undefined) frames.push([now, now - last]);
        last = now;
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    })()""")
    start = time.monotonic()
    g.goto(f"http://127.0.0.1:8398/{'?' + query if query else ''}", wait_until="domcontentloaded", timeout=55000)
    g.wait_for_selector("[role=dialog]", timeout=max(1, (start + 62 - time.monotonic()) * 1000))
    g.wait_for_function(
        "() => document.querySelector('#cover img').naturalWidth > 0 || document.documentElement.dataset.open !== undefined",
        timeout=3000,
    )
    card = time.monotonic()
    card_ms = g.evaluate("performance.now()")
    early = {k: v.copy() for k, v in requests.items()}
    g.screenshot(path=out / "card.png", timeout=5000)
    g.wait_for_timeout(max(0, (card + 0.8 - time.monotonic()) * 1000))
    g.get_by_role("button", name="OK, bud").click(timeout=3000)
    if not g.locator("html[data-open]").count():
        assert g.locator("#cover img").is_visible()
    g.wait_for_selector("html[data-open]", state="attached", timeout=max(1, (start + 65 - time.monotonic()) * 1000))
    walk_at = time.monotonic()
    walking = {k: v.copy() for k, v in requests.items()}
    g.wait_for_timeout(max(0, (card + 20 - time.monotonic()) * 1000))
    late = {k: v.copy() for k, v in requests.items()}
    picture, walk, frames, detail, calls, tris = g.evaluate(
        """from => [
      performance.getEntriesByName("open")[0]?.startTime,
      performance.getEntriesByName("walk")[0]?.startTime,
      window.framesBeforeVisit.filter(([at]) => at >= from + 12000 && at <= from + 20000).map(([, ms]) => ms),
      document.body.dataset.detail, document.body.dataset.calls, document.body.dataset.tris
    ]""",
        card_ms,
    )
    guide = g.get_by_role("region", name="Guide")
    if guide.is_visible():
        guide.get_by_role("button", name="Skip").click(timeout=2000)
    g.screenshot(path=out / "20s.png", timeout=5000)
    b.close()


def files(items):
    for url, size in items.values():
        if not url.startswith("http://127.0.0.1:8398/"):
            continue
        path = url.removeprefix("http://127.0.0.1:8398/").split("?")[0] or "index.html"
        file = root / "dist-public" / path
        if file.is_file():
            yield path, size, file.stat().st_size


(out / "requests.json").write_text(json.dumps([early, late, walking]))
print(
    f"Card {card - start:.2f} s, first picture {picture / 1000:.2f} s"
    if picture
    else f"Card {card - start:.2f} s, first picture unknown"
)
print(f"Can walk {(walk / 1000) if walk else walk_at - start:.2f} s")
for name, items in [("Before card", early), ("Before walking", walking), ("After 20 s", late)]:
    seen = list(files(items))
    public = sum(raw if Path(path).suffix in (".glb", ".bones", ".pose") and size else size for path, size, raw in seen)
    print(
        f"{name}: {sum(n for _, n, _ in seen) / 1048576:.2f} MiB transferred, {public / 1048576:.2f} MiB at host compression, {len(seen)} files"
    )
if len(frames) > 1:
    print(
        f"Detail {detail or args.detail}: {statistics.median(frames):.2f} ms median, {statistics.quantiles(frames, n=20)[18]:.2f} ms p95, {len(frames)} frames, {calls} draw calls, {tris} triangles"
    )
groups = collections.defaultdict(lambda: [0, 0, 0])
for path, size, raw in files(early):
    parts = path.split("/")
    group = parts[0]
    if group == "models" and len(parts) >= 3:
        group = "/".join(parts[:2])
        if parts[1] == "packed-1":
            group += "/" + re.split(r"[\d_\-]", parts[-1], maxsplit=1)[0]
    groups[group][0] += size
    groups[group][1] += raw
    groups[group][2] += 1
for group, (size, raw, count) in sorted(groups.items(), key=lambda group: -group[1][0]):
    print(f"{size / 1048576:6.2f} MiB transferred, {raw / 1048576:6.2f} MiB on disk, {count:4d} files  {group}")
