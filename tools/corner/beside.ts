import { devices, webkit } from "playwright";
import sharp, { type OverlayOptions } from "sharp";
import limits from "./check.json" with { type: "json" };

const [before, after, out] = process.argv.slice(2);
if (!out)
  throw new Error("usage: node tools/corner/beside.ts <address of the old page> <address of the new page> <picture>");
const { defaultBrowserType: _, ...device } = devices[limits.device],
  { places, wait, gap, title } = limits.beside,
  browser = await webkit.launch(),
  parts: OverlayOptions[] = [];
const card = { wide: 0, high: 0 };
const label = (text: string, across: number): Buffer =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${across}" height="${title}"><text x="0" y="${title - 14}" font-family="Helvetica" font-size="26" fill="#222">${text}</text></svg>`,
  );
try {
  for (const [row, place] of places.entries())
    for (const [column, base] of [before, after].entries()) {
      const page = await (
        await browser.newContext({ ...device, colorScheme: place.dark ? "dark" : "light" })
      ).newPage();
      await page.addInitScript(`navigator.getGamepads = () => [];
localStorage.setItem("welcomed", "1");
Object.defineProperty(Navigator.prototype, "maxTouchPoints", { get: () => 5 });`);
      await page.goto(`${base.replace(/\/?$/, "/")}?still&style=today&month=7&${place.query}`, { waitUntil: "commit" });
      await page.waitForFunction(() => document.documentElement.dataset.open !== undefined, undefined, {
        timeout: 60_000,
      });
      await page.waitForTimeout(wait * 1000);
      const corner = page.getByRole("region", { name: "Map", exact: true }).first(),
        picture = await corner.screenshot(),
        size = await sharp(picture).metadata();
      console.log(place.says, column ? "new" : "today", size.width, size.height);
      Object.assign(card, { wide: size.width, high: size.height });
      const left = gap + column * (card.wide + gap),
        top = gap + row * (card.high + gap + title);
      parts.push({ input: label(`${place.says}, ${column ? "new" : "as it is"}`, card.wide), left, top });
      parts.push({ input: picture, left, top: top + title });
      await page.context().close();
    }
} finally {
  await browser.close();
}
await sharp({
  create: {
    width: gap + 2 * (card.wide + gap),
    height: gap + places.length * (card.high + gap + title),
    channels: 3,
    background: "#ffffff",
  },
})
  .composite(parts)
  .png()
  .toFile(out);
