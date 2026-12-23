"""Mounts the minimap on a test element, rides it about, takes shots/minimap.png and times update()."""

import asyncio
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

from browser import chrome, serve, start  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

SHOTS = ROOT / "shots"
CROP = {"x": 1020, "y": 400, "width": 260, "height": 320}

MOUNT = """async () => {
  const { makeMinimap } = await import('/js/app/minimap.js');
  const { decodePlan } = await import('/js/core/plan.js');
  const G = await (await fetch('data/ground.json')).json();
  const city = await (await fetch('data/city.json')).json();
  const { blocks } = await decodePlan(city, G.venues);
  const host = document.createElement('div');
  host.id = 'mm-test';
  document.body.append(host);
  const map = makeMinimap({ G, B: blocks, host });
  Object.assign(window, { __mm: map, __G: G, __B: blocks, __make: makeMinimap, __target: null });
  const loop = () => {
    const p = __o.pl;
    const friends = [{ x: p.x + 130, z: p.z + 60 }, { x: p.x - 180, z: p.z - 90, colour: '#12823b' }];
    map.update({ x: p.x, z: p.z, yaw: p.yaw, target: __target ?? p.job, friends });
    requestAnimationFrame(loop);
  };
  loop();
}"""

PLACE = """([x, z, yaw, dx, dz]) => {
  Object.assign(__o.pl, { x, z, yaw, v: 0 });
  window.__target = { x: x + dx, z: z + dz };
}"""

COST = """async (synthetic) => {
  const side = 187;
  const grid = {
    n: side * side,
    park: new Uint8Array(side * side),
    at: (i) => [(i % side) * 60 - 5600, Math.floor(i / side) * 60 - 5600],
    ring(i) {
      const [x, z] = grid.at(i);
      return [x - 22, z - 22, x, z - 26, x + 22, z - 22, x + 26, z, x + 22, z + 22, x - 22, z + 22];
    },
  };
  const B = synthetic ? grid : __B;
  const host = document.createElement('div');
  document.body.append(host);
  let began = performance.now();
  const map = __make({ G: __G, B, host });
  const build = performance.now() - began;
  const canvas = host.querySelector('.mm-round').getContext('2d');
  const script = [];
  const flushed = [];
  for (let i = 0; i < 160; i++) {
    await new Promise((done) => setTimeout(done, 55));
    began = performance.now();
    map.update({ x: -2000 + i * 25, z: 300 + i * 4, yaw: i / 40, target: { x: 900, z: 900 }, friends: [] });
    script.push(performance.now() - began);
    canvas.getImageData(0, 0, 1, 1);
    flushed.push(performance.now() - began);
  }
  began = performance.now();
  host.querySelector('.mm-open').click();
  host.querySelector('.mm-city').getContext('2d').getImageData(0, 0, 1, 1);
  const whole = performance.now() - began;
  host.querySelector('dialog').close();
  host.remove();
  const of = (a) => {
    const s = a.slice(1).sort((x, y) => x - y);
    return { first: +a[0].toFixed(2), median: +s[s.length >> 1].toFixed(2), p95: +s[(s.length * 0.95) | 0].toFixed(2) };
  };
  return { blocks: B.n, build: +build.toFixed(1), update: of(script), withRaster: of(flushed), cityOpen: +whole.toFixed(1) };
}"""


async def open_page(browser, url, errors, **options):
    page = await browser.new_page(**options)
    page.on("pageerror", lambda e: errors.append(f"page error: {e}"))
    page.on("console", lambda m: m.type == "error" and errors.append(f"console error: {m.text[:300]}"))
    await start(page, url)
    await page.evaluate("__o.stop(); __o.setMode('play')")
    await page.evaluate(MOUNT)
    return page


async def shot(page, name, **options):
    path = SHOTS / f"minimap-{name}.png"
    await page.screenshot(path=path, **options)
    return path


async def focused(page):
    return await page.evaluate("document.activeElement?.className ?? ''")


async def desktop(browser, url, errors):
    page = await open_page(browser, url, errors, viewport={"width": 1280, "height": 800}, device_scale_factor=2)
    await page.evaluate("__o.setTime('midday')")
    await page.evaluate(PLACE, [330, 250, 3.6, -190, -130])
    await page.wait_for_timeout(2500)
    full = await shot(page, "screen", scale="css")
    day = await shot(page, "day", clip=CROP)
    await page.evaluate("__o.setTime('midnight')")
    await page.wait_for_timeout(2500)
    night = await shot(page, "night", clip=CROP)
    await page.evaluate(PLACE, [586, -200, 1.2, -2600, 1900])
    await page.wait_for_timeout(700)
    outside = await shot(page, "outside", clip=CROP)
    await page.evaluate(PLACE, [1446, 256, 1.2, 100, 100])
    await page.wait_for_timeout(600)
    title = await shot(page, "title", scale="css")
    await page.evaluate(PLACE, [586, -200, 1.2, -2600, 1900])
    await page.wait_for_timeout(700)
    await page.keyboard.press("m")
    await page.wait_for_timeout(600)
    inside = await focused(page)
    large = await shot(page, "large", scale="css")
    await page.keyboard.press("Escape")
    escaped = await page.evaluate("!document.querySelector('.mm-dialog').open")
    await page.focus(".mm-open")
    await page.keyboard.press("Enter")
    opened = await page.evaluate("document.querySelector('.mm-dialog').open")
    await page.keyboard.press("m")
    back = await focused(page)
    checks = {
        "focus goes in": inside == "mm-close",
        "Escape closes": escaped,
        "Enter opens": opened,
        "focus comes back": back == "mm-open",
    }
    errors.extend(name for name, ok in checks.items() if not ok)
    for synthetic in (False, True):
        print(await page.evaluate(COST, synthetic))
    await page.close()
    return full, title, day, night, outside, large


async def phone(browser, url, errors):
    page = await open_page(
        browser,
        url,
        errors,
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        has_touch=True,
        is_mobile=True,
    )
    await page.evaluate("__o.setTime('midday')")
    await page.evaluate(PLACE, [330, 250, 3.6, -190, -130])
    await page.wait_for_timeout(2000)
    full = await shot(page, "phone", scale="css")
    await page.tap(".mm-open")
    await page.wait_for_timeout(500)
    large = await shot(page, "phone-large", scale="css")
    await page.close()
    return full, large


def sheet(day, night, outside, small, large):
    out = Image.new("RGB", (1800, 1500), "#222222")
    draw = ImageDraw.Draw(out)
    cells = [
        ("riding, day", day, (0, 0, 480, 600)),
        ("riding, night", night, (500, 0, 480, 600)),
        ("target outside the circle", outside, (1000, 0, 480, 600)),
        ("phone", small, (1500, 0, 300, 650)),
        ("large map (M)", large, (0, 650, 1360, 850)),
    ]
    for label, path, (x, y, w, h) in cells:
        image = Image.open(path).convert("RGB")
        image.thumbnail((w, h - 24), Image.Resampling.LANCZOS)
        out.paste(image, (x, y + 24))
        draw.text((x + 6, y + 6), label, fill="#ffffff")
    out.save(SHOTS / "minimap.png")


async def main():
    SHOTS.mkdir(exist_ok=True)
    errors = []
    with serve() as url:
        async with chrome() as browser:
            _, _, day, night, outside, large = await desktop(browser, url, errors)
            small, _ = await phone(browser, url, errors)
    sheet(day, night, outside, small, large)
    if errors:
        sys.exit("\n".join(errors))


asyncio.run(main())
