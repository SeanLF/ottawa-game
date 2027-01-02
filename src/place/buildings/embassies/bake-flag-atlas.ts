import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { catalogue } from "./rules.ts";

const here = new URL(".//", import.meta.url),
  picture = "embassy-flags-2.webp",
  source = "https://raw.githubusercontent.com/hampusborgos/country-flags/c09927e63705529bbf59ca6684cd9b23225dddad/svg/",
  own = ["on", "ot"],
  page = { wide: 256, high: 160 };
const { included } = catalogue.parse(JSON.parse(await readFile(new URL("embassies.json", here), "utf8"))),
  countries = [...[...new Set(included.map((e) => e.country))].sort(), "ca", ...own];
const drawing = async (country: string): Promise<Buffer> => {
  const path = new URL(`flags/${country}.svg`, here);
  try {
    return await readFile(path);
  } catch {
    const answer = await fetch(`${source}${country}.svg`);
    if (!answer.ok) throw new Error(`${country}: ${answer.status}`);
    const svg = Buffer.from(await answer.arrayBuffer());
    await writeFile(path, svg);
    return svg;
  }
};
await mkdir(new URL("flags/", here), { recursive: true });
const pages = await Promise.all(
  countries.map(async (country) => {
    const svg = await drawing(country),
      { width = 1, height = 1, density = 72 } = await sharp(svg).metadata(),
      sharper = Math.min(2400, Math.max(density, (density * page.wide * 2) / width));
    return {
      ratio: Number((height / width).toFixed(3)),
      ink: await sharp(svg, { density: sharper }).resize(page.wide, page.high, { fit: "fill" }).png().toBuffer(),
    };
  }),
);
await sharp({
  create: {
    width: page.wide,
    height: page.high * pages.length,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(pages.map(({ ink }, k) => ({ input: ink, left: 0, top: k * page.high })))
  .webp({ quality: 92, alphaQuality: 100 })
  .toFile(new URL(`../../../../public/${picture}`, here).pathname);
await writeFile(
  new URL("../../../base/drawing/shader-nodes/flag-atlas.json", here),
  JSON.stringify(
    { ...page, countries, ratios: pages.map(({ ratio }) => ratio), source, license: "Public domain" },
    null,
    2,
  ),
);
