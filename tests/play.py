"""Play in headless Chrome with real key presses: ride, kick, throw, walk to the river, two tabs, and no Rapier."""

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
    hint = await page.inner_text(".pl-spots")
    assert "Take a" in hint, f"the hint offers a bicycle: {hint}"
    assert await page.evaluate("__o.play.docks.docksNear(__o.pl.x, __o.pl.z, 4).length") == 1, "a dock is here"
    await page.keyboard.press("e")
    assert (await page.evaluate(WHERE))["bike"], "E takes a bicycle"
    await page.evaluate("__o.pl.yaw += Math.PI * 0.8")
    path = await hold(page, ["w"], 4)
    print("ride", [(round(p["x"], 1), round(p["z"], 1), round(p["v"], 1)) for p in path[::3]])
    assert gone(path) > 6, "W rides"
    turn = await hold(page, ["w", "a"], 1)
    assert max(abs(p["lean"]) for p in turn) > 0.08, "it leans"
    await page.keyboard.press(" ")
    await page.wait_for_timeout(100)
    assert await page.evaluate("__o.pl.air > 0"), "Space hops"
    await page.wait_for_function("__o.pl.air === 0")
    await page.keyboard.down("s")
    await page.wait_for_function("Math.hypot(__o.pl.vx, __o.pl.vz) < 0.6", timeout=4000)
    await page.keyboard.up("s")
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


WAIT_HERE = """() => {
  const { now } = Date;
  const here = now();
  Date.now = () => here;
  window.go = () => { const late = now() - here; Date.now = () => now() - late; };
}"""
INSIDE = "({ me: __o.pl.y, eye: __o.cam.position.y })"
MONEY = "parseInt([...document.querySelectorAll('b')].find((b) => b.textContent.endsWith(' $')).textContent)"
BESIDE = """() => {
  const { pl, play } = __o;
  return Math.min(...play.trams.cars().map(({ x, z, dx, dz, half }) => {
    const [px, pz] = [pl.x - x, pl.z - z];
    return Math.hypot(Math.max(0, Math.abs(px * dx + pz * dz) - half), px * dz - pz * dx);
  }));
}"""


async def tram(browser, url):
    page = await browser.new_page(viewport=SMALL, reduced_motion="reduce")
    await load(page, url)
    await play(page)
    line, hint = "#play", "document.querySelector('#play').textContent"
    await page.evaluate(SOON)
    await page.wait_for_timeout(700)
    print(await page.inner_text(line))
    assert "Tram to" in await page.inner_text(line), "the hint tells which tram comes and when"
    await page.wait_for_function(f"{hint}.includes('Board the tram to')", timeout=20000)
    await page.evaluate(WAIT_HERE)
    print(await page.inner_text(line))
    await page.keyboard.press("e")
    assert await page.evaluate("!!__o.pl.tram"), "E gets on"
    await page.wait_for_timeout(1200)
    inside = await page.evaluate(INSIDE)
    assert inside["me"] < 1.6 and 1 < inside["eye"] < 2.9, f"you are in the car, not on it: {inside}"
    await page.keyboard.press("f")
    await page.wait_for_function(f"{hint}.includes('Stand up')", timeout=5000)
    await page.keyboard.press("e")
    await page.wait_for_function("!__o.pl.tram", timeout=5000)
    assert await page.evaluate(BESIDE) > 1.5, "you get off beside the tram"
    await page.wait_for_function(f"{hint}.includes('Slip on without paying')", timeout=5000)
    money = await page.evaluate(MONEY)
    await page.keyboard.press("r")
    assert await page.evaluate("!!__o.pl.tram"), "and may get on again, without paying"
    late = "[...document.querySelectorAll('.pl-spots .on')].some((p) => p.textContent.includes('Pay the fare'))"
    await page.wait_for_function(late, timeout=5000)
    await page.keyboard.press("r")
    await page.wait_for_function(f"!({late}) && {MONEY} < {money}", timeout=5000)
    await page.evaluate("go()")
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


WALL_AHEAD = """() => {
  const { me, around: { space } } = __o.play;
  for (let r = 3; r < 60; r += 2) for (let a = 0; a < 6.28; a += 0.3) {
    const [x, z] = [me.x + Math.sin(a) * r, me.z + Math.cos(a) * r];
    if (space.occupied(x, z, 1)) continue;
    for (let yaw = 0; yaw < 6.28; yaw += 0.2) {
      const [here, left, right] = [0, -0.2, 0.2].map((a) =>
        space.cast(x, 1.2, z, Math.sin(yaw + a), 0, Math.cos(yaw + a), 40, 0.5));
      if (here.wall < 12 || here.wall > 20 || here.thin < here.wall) continue;
      if (Math.abs(left.wall - right.wall) > 1 || left.wall < here.wall) continue;
      if (space.cast(x, 0.3, z, Math.sin(yaw), 0, Math.cos(yaw), 40, 0.6).wall < here.wall - 1) continue;
      return Object.assign(me, { x, z, yaw });
    }
  }
}"""
SEEN = """(() => {
  const { me, camera, around: { space } } = __o.play;
  const { x, y, z } = __o.cam.position;
  const inside = [];
  space.near(x, z, 0.05, (t) => {
    const [dx, dz] = [x - t.x, z - t.z];
    const [a, b] = [Math.abs(dx * t.cos + dz * t.sin) - t.l, Math.abs(dz * t.cos - dx * t.sin) - t.d];
    const deep = t.l === undefined ? Math.hypot(dx, dz) - t.r : Math.max(a, b);
    if (deep < 0 && !t.thin && t.low < y - 0.3 && t.high > y - 0.3) inside.push([t.kind ?? 'house', deep]);
  });
  const through = space.occupied(me.x, me.z, 0.15, 0.5, 1.5);
  return { reach: camera.reach, inside, through, down: me.down, y: me.y };
})()"""


async def watch(page, seconds, every=0.05):
    seen = []
    for _ in range(round(seconds / every)):
        await page.wait_for_timeout(every * 1000)
        seen.append(await page.evaluate(SEEN))
    return seen


async def feel(browser, url):
    page = await browser.new_page(viewport=SMALL)
    await load(page, url)
    await play(page)
    await page.evaluate(WALL_AHEAD)
    await page.wait_for_timeout(300)
    await page.keyboard.down("Shift")
    await page.keyboard.down("w")
    seen = await watch(page, 1)
    await page.keyboard.press(" ")
    leap = await watch(page, 0.8)
    seen += leap + await watch(page, 2)
    assert max(p["y"] for p in leap) - min(p["y"] for p in leap) > 0.3, "Space jumps"
    assert not any(p["through"] for p in seen), "you never pass through a wall, a tree or a table"
    await page.keyboard.up("w")
    await page.evaluate(WALL_AHEAD)
    await page.evaluate("""() => {
      const { me } = __o.play;
      Object.assign(me, { bike: true, electric: true, charge: 1, vx: Math.sin(me.yaw) * 9, vz: Math.cos(me.yaw) * 9 });
    }""")
    await page.keyboard.down("w")
    await page.wait_for_function("__o.pl.down > 0", timeout=5000)
    fell = await page.evaluate("performance.now()")
    seen += await watch(page, 0.8)
    await page.wait_for_function("__o.pl.down === 0", timeout=5000)
    up = (await page.evaluate("performance.now()") - fell) / 1000
    await page.keyboard.up("w")
    await page.keyboard.up("Shift")
    print("up again after", round(up, 2), "s, camera reach", round(min(p["reach"] for p in seen), 2), "m at least")
    assert up < 2.6, f"up again soon: {up}"
    assert not (await page.evaluate(WHERE))["bike"], "a crash throws you off"
    away = await page.evaluate("Math.hypot(__o.play.loose().x - __o.pl.x, __o.play.loose().z - __o.pl.z)")
    print("the bike lies", round(away, 1), "m away")
    assert away < 6, "your bike lies there"
    assert not any(p["inside"] for p in seen), [p for p in seen if p["inside"]]
    assert not page.problems, page.problems
    await page.close()


VOICES = """async () => {
  const { VOICES } = await import('/js/app/play/voices.js');
  const out = {};
  for (const name in VOICES) {
    const audio = new OfflineAudioContext(1, 48000 * 3, 48000);
    const lasts = VOICES[name](audio, audio.destination, 0.1, {});
    const wave = (await audio.startRendering()).getChannelData(0);
    const peak = (from, to) => wave.slice(from * 48000, to * 48000).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    out[name] = { lasts, before: peak(0, 0.1), peak: peak(0.1, 3), after: peak(0.1 + lasts, 3) };
  }
  return out;
}"""


async def sound(browser, url):
    page = await browser.new_page(viewport=SMALL)
    await page.add_init_script("window.heard = 0; window.AudioContext = class { constructor() { heard++; } }")
    await load(page, url)
    await play(page)
    await page.keyboard.press("e")
    await page.keyboard.press("b")
    asked = await page.evaluate("__o.play.sound.asked")
    assert asked.get("bell") == 1, f"B rings the bell: {asked}"
    assert await page.evaluate("heard") == 0, "tests stay silent"
    for name, v in (await page.evaluate(VOICES)).items():
        print(f"{name:8} {v['lasts']:.2f} s, peak {v['peak']:.2f}")
        assert v["before"] == 0, f"{name} waits for its turn"
        assert 0.03 < v["peak"] < 1, f"{name} is heard and does not clip"
        assert v["after"] < 0.002, f"{name} ends when it says"
    assert not page.problems, page.problems
    await page.close()


MARKET = "Object.assign(__o.play.me, { x: 517, z: -318, yaw: 0.6, vx: 0, vz: 0, bike: false })"
STREET = """(() => {
  const { me, around: { space } } = __o.play;
  const near = [...__o.folk.people.values()].filter((p) => Math.hypot(p.x - me.x, p.z - me.z) < 60 && p.does !== 'gone');
  const up = near.filter((p) => !p.slot && !p.bike && Math.hypot(p.x - me.x, p.z - me.z) < 30);
  const least = (list, from) => list.reduce((d, p) => (p === from ? d : Math.min(d, Math.hypot(p.x - from.x, p.z - from.z))), 99);
  return {
    near: near.length,
    kinds: near.reduce((n, p) => ({ ...n, [p.slot?.role || p.scene?.kind || p.does]: (n[p.slot?.role || p.scene?.kind || p.does] ?? 0) + 1 }), {}),
    inside: up.filter((p) => space.occupied(p.x, p.z, 0.02)).length,
    touching: up.filter((p) => least(up, p) < 0.3).length,
    me: least(near.filter((p) => !p.slot?.seat), me),
    says: [...document.querySelectorAll('#tags .says')].map((s) => s.textContent),
  };
})()"""
SOMEBODY_AHEAD = """() => {
  const { me, around: { space } } = __o.play;
  for (const p of __o.folk.people.values()) {
    if (p.bike || p.does !== 'walk') continue;
    for (let yaw = 0; yaw < 6.28; yaw += 0.3) {
      const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
      const [x, z] = [p.x - dx * 9, p.z - dz * 9];
      if (space.occupied(x, z, 0.8) || space.cast(x, 0.5, z, dx, 0, dz, 20, 0.7).wall < 19) continue;
      Object.assign(me, { x, z, yaw, vx: dx * 7, vz: dz * 7, bike: true });
      return p.id;
    }
  }
}"""


async def crowd(browser, url):
    page = await browser.new_page(viewport=SMALL)
    await load(page, url)
    await play(page)
    await page.evaluate(MARKET)
    await page.wait_for_timeout(3000)
    first = await page.evaluate(STREET)
    print("market", {k: v for k, v in first.items() if k != "me"})
    assert 50 <= first["near"] <= 130, f"the market is busy: {first['near']}"
    assert {"keeper", "queue", "cafe"} <= set(first["kinds"]), f"people do different things: {first['kinds']}"
    id = await page.evaluate("[...__o.folk.people.values()].find((p) => p.does === 'walk' && !p.bike).id")
    assert await page.evaluate("(id) => __o.folk.react(id, 'point', __o.play.me, 2)", id), "you can address somebody"
    await page.wait_for_timeout(200)
    assert await page.evaluate("(id) => __o.folk.people.get(id).hand", id) == "point", "and they do it"
    seen, words = [first], []
    await page.keyboard.down("w")
    for turn in range(14):
        assert await page.evaluate(SOMEBODY_AHEAD), "somebody walks here"
        if turn == 2:
            await page.keyboard.press("b")
        for _ in range(12):
            await page.wait_for_timeout(100)
            seen.append(await page.evaluate(STREET))
            words += [w for w in seen[-1]["says"] if w not in words]
        if turn > 3 and words:
            break
    await page.keyboard.up("w")
    least = min(p["me"] for p in seen)
    print("nearest you came to anybody", round(least, 2), "m, they said", words)
    assert least > 0.3, "people get out of the way of a bike"
    assert words, "and tell you what they think"
    for what in ("inside", "touching"):
        assert max(p[what] for p in seen) == 0, f"{what}: {[p[what] for p in seen]}"
    assert not page.problems, page.problems
    await page.close()


DRAWN = Path(__file__).with_name("drawn.js")
CLIFF = (
    "([x, z]) => { drawn.put(x, z); return new Promise((done) => setTimeout(() => done(drawn.people(110)), 1500)); }"
)


async def valley(browser, url):
    page = await browser.new_page(viewport=SMALL, reduced_motion="reduce")
    await page.route("**/drawn.js", lambda route: route.fulfill(path=DRAWN, content_type="text/javascript"))
    await load(page, url)
    await play(page)
    await page.evaluate("import('/drawn.js').then((all) => { window.drawn = all; })")
    for bike in (False, True):
        await page.keyboard.down("w")
        end = await page.evaluate("(bike) => drawn.toTheRiver(bike)", bike)
        await page.keyboard.up("w")
        assert "stuck" not in end, f"you get down to the river: {end['stuck']}"
        low = min(p["y"] for p in end["feet"])
        print("by bike" if bike else "on foot", "down to", round(low, 1), "m")
        assert low < -21.5, "which lies far below Parliament"
        stands("your feet are on what you see", end["feet"])
        stands("and so are everybody's", end["crowd"])
    for place in ([-97, -112], [-200, -60], [215, -240]):
        stands(f"people near {place} walk on the ground", await page.evaluate(CLIFF, place))
    assert not page.problems, page.problems
    await page.close()


def stands(what, places):
    worst = max(places, key=lambda p: abs(p["off"]), default={"off": 0})
    bad = [p for p in places if abs(p["off"]) > 0.4 and (p["off"] > 0 or p.get("far", 0) < 55)]
    print(f"{what}: {len(places)} places, {len(bad)} wrong, worst {worst}")
    assert not bad, f"{what}: {bad[:3]}"


PARTS = {
    **{"ride": ride, "feel": feel, "crowd": crowd, "sound": sound, "valley": valley},
    **{"tabs": tabs, "tram": tram, "blocked": blocked},
}


async def main(names):
    with serve() as url:
        async with chrome() as browser:
            for name in names:
                await asyncio.wait_for(PARTS[name](browser, url), 58)
                print(name, "ok", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("part", nargs="*", choices=[*PARTS, []])
    asyncio.run(main(parser.parse_args().part or list(PARTS)))
