"""Runs one JavaScript file in the started page and prints what it returns."""

import asyncio
import sys
from pathlib import Path

from browser import chrome, serve, start


async def main(script):
    with serve() as url:
        async with chrome() as browser:
            page = await browser.new_page(viewport={"width": 700, "height": 430})
            page.on("pageerror", lambda e: print("PAGEERR", e))
            await start(page, url)
            print(await page.evaluate(Path(script).read_text()))


asyncio.run(asyncio.wait_for(main(sys.argv[1]), 50))
