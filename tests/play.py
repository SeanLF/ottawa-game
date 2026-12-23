"""Play in headless Chrome with real key presses: ride, kick, throw, two tabs, and no Rapier."""

import argparse
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from browser import chrome, serve, start  # noqa: E402

SMALL = {"width": 640, "height": 400}
RAPIER = "**/rapier3d-compat*/**"
WHERE = "(({x, z, y, yaw, vx, vz, lean, bike}) => ({x, y, z, yaw, lean, bike, v: Math.hypot(vx, vz)}))(__o.pl)"
FRAMES = """(n) => new Promise((done) => {
  const seen = []; let last = performance.now();
  const next = (t) => { seen.push(t - last); last = t; seen.length < n ? requestAnimationFrame(next) : done(seen); };
  requestAnimationFrame(next);
})"""


async def load(page, url):
    page.problems = []
    page.on("pageerror", lambda e: page.problems.append(str(e)))
    await start(page, url)


async def play(page, solid=True):
    await page.evaluate("__o.stop(); __o.setMode('play')")
    if solid:
        await page.wait_for_function("__o.play.stats().solid && __o.play.stats().waiting === 0", timeout=15000)


async def hold(page, keys, seconds, every=0.25, until=None):
    for key in keys:
        await page.keyboard.down(key)
    path = []
    for _ in range(round(seconds / every)):
        await page.wait_for_timeout(every * 1000)
        path.append(await page.evaluate(WHERE))
        if until and gone(path) > until:
            break
    for key in keys:
        await page.keyboard.up(key)
    return path


def gone(path):
    return ((path[-1]["x"] - path[0]["x"]) ** 2 + (path[-1]["z"] - path[0]["z"]) ** 2) ** 0.5


async def ride(browser, url):
    page = await browser.new_page(viewport=SMALL, reduced_motion="reduce")
    await load(page, url)
    await play(page)
    first = await page.evaluate(WHERE)
    assert not first["bike"], "you start on foot"
    hint = await page.inner_text("#keys .k")
    assert "E take a" in hint, f"the hint offers a bicycle: {hint}"
    assert await page.evaluate("__o.play.docks.docksNear(__o.pl.x, __o.pl.z, 4).length") == 1, "a dock is here"
    await page.keyboard.press("e")
    assert (await page.evaluate(WHERE))["bike"], "E takes a bicycle"
    await page.evaluate("__o.pl.yaw += Math.PI * 0.8")
    path = await hold(page, ["w"], 4)
    print("ride", [(round(p["x"], 1), round(p["z"], 1), round(p["v"], 1)) for p in path[::3]])
    assert gone(path) > 6, "W rides"
    turn = await hold(page, ["w", "a"], 1)
    assert max(abs(p["lean"]) for p in turn) > 0.08, "it leans"
    await hold(page, [" "], 2)
    assert (await page.evaluate(WHERE))["v"] < 0.6, "Space brakes"
    await page.evaluate("__o.setSeason('winter')")
    await page.wait_for_timeout(2500)
    await page.keyboard.press("e")
    assert not (await page.evaluate(WHERE))["bike"], "E gets off"
    await page.keyboard.press("f")
    balls = await page.evaluate("__o.play.props().all.filter((p) => p.kind === 'snowball').length")
    assert balls == 1, "F throws a snowball in winter"
    frames = sorted(await page.evaluate(FRAMES, 60))
    print("frame ms median", round(frames[30], 1), "stats", await page.evaluate("__o.play.stats()"))
    assert not page.problems, page.problems
    await page.close()


async def tabs(browser, url):
    context = await browser.new_context(viewport=SMALL, reduced_motion="reduce")
    one, two = await context.new_page(), await context.new_page()
    await asyncio.gather(load(one, url), load(two, url))
    await play(one)
    await play(two)
    await two.wait_for_function("__o.play.stats().friends.length === 1", timeout=8000)
    await one.wait_for_function("__o.play.stats().friends.length === 1", timeout=8000)
    seen = "__o.play.stats().friends[0]"
    before = await two.evaluate(seen)
    await one.evaluate("__o.pl.yaw += Math.PI * 0.8")
    await one.keyboard.down("w")
    path = []
    for _ in range(12):
        await one.wait_for_timeout(150)
        path.append(await two.evaluate(seen))
    await one.keyboard.up("w")
    await one.wait_for_timeout(1200)
    after, true = await two.evaluate(seen), await one.evaluate(WHERE)
    print(
        "friend",
        before["name"],
        [round(p["x"] - before["x"], 2) for p in path],
        await one.evaluate("__o.play.stats().sent"),
    )
    assert gone([before, after]) > 1, "one tab sees the other move"
    assert abs(after["x"] - true["x"]) < 0.1 and abs(after["z"] - true["z"]) < 0.1, "and ends where the other stands"
    steps = [gone([a, b]) for a, b in zip(path, path[1:], strict=False)]
    assert max(steps) < 3, f"without jumps: {steps}"
    await one.evaluate("""() => {
      const line = new BroadcastChannel('ottawa-3000');
      const say = (from, presence) => line.postMessage({ from, presence });
      say('nan', { id: [1, 1], at: [1, NaN, 0, 0, 0, 0, 0] });
      say('text', { id: ['<img src=x>', 1], at: [1, 0, 0, 0, 0, 0, 0] });
      say('nothing', 7);
      line.postMessage(null);
      line.postMessage({ from: 'x', topic: 'snowball', data: { evil: true } });
    }""")
    await two.wait_for_timeout(400)
    assert await two.evaluate("__o.play.stats().friends.length") == 1, "bad states are nobody"
    assert "Join" in await two.inner_text("#friends")
    await two.evaluate("__o.setSeason('winter')")
    await one.close(run_before_unload=False)
    await two.wait_for_function("__o.play.stats().friends.length === 0", timeout=8000)
    assert not one.problems + two.problems, one.problems + two.problems
    await context.close()


SOON = """() => {
  const { trams, me } = __o.play;
  const soon = trams.stopsNear(0, 0, 5000).map((s) => ({ s, wait: trams.coming(s.x, s.z, 1).seconds }))
    .filter(({ wait }) => wait > 7 && wait < 9)[0].s;
  Object.assign(me, { x: soon.x, z: soon.z });
}"""


async def tram(browser, url):
    page = await browser.new_page(viewport=SMALL, reduced_motion="reduce")
    await load(page, url)
    await play(page)
    line, hint = "#keys", "document.querySelector('#keys').textContent"
    await page.evaluate(SOON)
    await page.wait_for_timeout(700)
    print(await page.inner_text(line))
    assert "Tram to" in await page.inner_text(line), "the hint tells which tram comes and when"
    await page.wait_for_function(f"{hint}.includes('E get on the tram to')", timeout=20000)
    print(await page.inner_text(line))
    await page.keyboard.press("e")
    assert await page.evaluate("!!__o.pl.tram"), "E gets on"
    await page.wait_for_function(f"{hint}.includes('Next stop')", timeout=20000)
    print(await page.inner_text(line))
    start_at = await page.evaluate(WHERE)
    await page.keyboard.press("e")
    await page.wait_for_timeout(5000)
    await page.screenshot(path=Path(__file__).parent.parent / "shots" / "on-board.png")
    assert await page.evaluate("!!__o.pl.tram"), "you stay on until the stop"
    moved = gone([start_at, await page.evaluate(WHERE)])
    assert moved > 10, f"the tram carries you: {moved}"
    await page.close()


async def blocked(browser, url):
    page = await browser.new_page(viewport=SMALL, reduced_motion="reduce")
    await page.route(RAPIER, lambda route: route.abort())
    await load(page, url)
    await play(page, solid=False)
    await page.wait_for_timeout(1500)
    assert not await page.evaluate("__o.play.stats().solid")
    await page.keyboard.press("e")
    await page.evaluate("__o.pl.yaw += Math.PI * 0.8")
    path = await hold(page, ["w"], 12, until=6)
    print("no rapier", round(gone(path), 1), "m, says:", await page.inner_text("#say"))
    assert gone(path) > 5, "you can still ride"
    assert not page.problems, page.problems
    await page.close()


PARTS = {"ride": ride, "tabs": tabs, "tram": tram, "blocked": blocked}


async def main(names):
    with serve() as url:
        async with chrome() as browser:
            for name in names:
                await PARTS[name](browser, url)
                print(name, "ok", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("part", nargs="*", choices=[*PARTS, []])
    asyncio.run(asyncio.wait_for(main(parser.parse_args().part or list(PARTS)), 58))
