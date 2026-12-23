"""Screenshots of the page after running JavaScript in it: shots.py name="js" name="js"."""

import argparse
import asyncio
from pathlib import Path

from browser import chrome, serve, start
from PIL import Image

SHOTS = Path(__file__).resolve().parent.parent / "shots"


def arguments():
    parser = argparse.ArgumentParser(description=__doc__)
    view = parser.add_mutually_exclusive_group()
    view.add_argument("--phone", action="store_true")
    view.add_argument("--webgl", action="store_true")
    parser.add_argument("--dpr", type=float, default=1)
    parser.add_argument("--sheet", help="also tile every shot into shots/SHEET")
    parser.add_argument("shot", nargs="+", type=lambda s: s.split("=", 1), help='name="js"')
    return parser.parse_args()


def sheet(paths, out, width=1000):
    images = [Image.open(p).convert("RGB") for p in paths]
    images = [i.resize((width, round(i.height * width / i.width))) for i in images]
    height = images[0].height
    canvas = Image.new("RGB", (width * 2, height * ((len(images) + 1) // 2)))
    for k, image in enumerate(images):
        canvas.paste(image, (width * (k % 2), height * (k // 2)))
    canvas.save(out)


async def main(args):
    SHOTS.mkdir(exist_ok=True)
    size = {"width": 390, "height": 844} if args.phone else {"width": 1400, "height": 860}
    paths = []
    with serve() as url:
        async with chrome() as browser:
            page = await browser.new_page(viewport=size, device_scale_factor=args.dpr)
            page.on("pageerror", lambda e: print("PAGEERR", e))
            page.on("console", lambda m: m.type in ("error", "warning") and print("LOG", m.text[:420]))
            await start(page, url + ("#webgl" if args.webgl else ""))
            await page.evaluate("__o.stop()")
            await page.wait_for_timeout(900)
            for name, script in args.shot:
                await page.evaluate(script)
                await page.wait_for_timeout(2600)
                paths.append(SHOTS / f"{name}.png")
                await page.screenshot(path=paths[-1])
                print(paths[-1], await page.evaluate("__o.info"))
    if args.sheet:
        sheet(paths, SHOTS / args.sheet)


asyncio.run(main(arguments()))
