"""The page loads, every mode, time and winter render inside budget, every probe finds nothing."""

import asyncio
import sys
from pathlib import Path
from statistics import median_low

from browser import chrome, serve, start

PROBES = sorted(Path(__file__).parent.glob("*.probe.js"))
MAX_TRIANGLES = 35_000_000
MAX_CALLS = 1000
FRAMES = """(ms) => new Promise((done) => {
  const seen = [], start = performance.now();
  const next = () => {
    const { frames, calls, tris } = __o.info;
    if (frames !== seen.at(-1)?.frames) seen.push({ frames, calls, tris });
    performance.now() - start < ms ? requestAnimationFrame(next) : done(seen);
  };
  next();
})"""
STATES = [("setMode", "m", m) for m in ("map", "transit", "city", "play", "ride", "tour")]
STATES += [("setTime", "t", t) for t in ("midday", "golden", "midnight")]
STATES += [("setSeason", "s", "winter")]


async def check(page, method, data, name, errors):
    state = f"{method}('{name}')"
    if not await page.query_selector(f"button[data-{data}='{name}']"):
        errors.append(f"{state}: the page has no such button")
    await page.evaluate(f"__o.{state}")
    await page.wait_for_timeout(1200)
    seen = await page.evaluate(FRAMES, 800)
    info = {key: median_low(frame[key] for frame in seen) for key in ("calls", "tris")}
    fps = (seen[-1]["frames"] - seen[0]["frames"]) / 0.8
    print(f"{state:24} fps {fps:5.1f}  calls {info['calls']:5}  tris {info['tris']:>11,}", flush=True)
    if info["tris"] > MAX_TRIANGLES:
        errors.append(f"{state}: {info['tris']:,} triangles, budget {MAX_TRIANGLES:,}")
    if info["calls"] > MAX_CALLS:
        errors.append(f"{state}: {info['calls']} draw calls, budget {MAX_CALLS}")
    for probe in PROBES:
        result = await page.evaluate(probe.read_text())
        if result["bad"] or not result["checked"]:
            errors.append(f"{state}: {probe.name}: checked {result['checked']}, bad {result['bad'][:3]}")


async def run(url, console, errors):
    async with chrome() as browser:
        page = await browser.new_page(viewport={"width": 700, "height": 430}, reduced_motion="reduce")
        page.on("pageerror", lambda e: errors.append(f"page error: {e}"))
        page.on("console", lambda m: console.append(f"{m.type}: {m.text[:300]}"))
        page.on("console", lambda m: m.type == "error" and errors.append(f"console error: {m.text[:300]}"))
        await start(page, url)
        await page.evaluate("__o.stop()")
        for state in STATES:
            await check(page, *state, errors)


async def main():
    console, errors = [], []
    with serve() as url:
        try:
            await asyncio.wait_for(run(url, console, errors), 55)
        except Exception as e:
            errors.append(f"{type(e).__name__}: {e}")
    if errors:
        print("\nlast console lines:", *console[-10:], "\nsmoke failed:", *dict.fromkeys(errors), sep="\n")
        sys.exit(1)


asyncio.run(main())
