import { readFile, writeFile, mkdir } from "node:fs/promises";
import sharp from "sharp";
import type { Embassy } from "./rules.ts";
const here = new URL("./", import.meta.url),
  root = new URL("../../public/", here);
const { included }: { included: Embassy[] } = JSON.parse(await readFile(new URL("embassies.json", here), "utf8"));
const countries = [...[...new Set(included.map((e) => e.country))].sort(), "ca", "on", "ot"];
const cell = { across: 8, wide: 128, high: 96, edge: 2 };
const version = "7.5.0",
  source = `https://raw.githubusercontent.com/lipis/flag-icons/v${version}/`;
await mkdir(new URL("flags/", here), { recursive: true });
const parts = [];
for (let i = 0; i < countries.length; i++) {
  const country = countries[i],
    path = new URL(`flags/${country}.svg`, here);
  let svg: Buffer;
  try {
    svg = await readFile(path);
  } catch {
    const r = await fetch(`${source}flags/4x3/${country}.svg`);
    if (!r.ok) throw Error(`${country}: ${r.status}`);
    svg = Buffer.from(await r.arrayBuffer());
    await writeFile(path, svg);
  }
  parts.push({
    input: await sharp(svg)
      .resize(124, 93)
      .extend({ top: 1, bottom: 2, left: 2, right: 2, extendWith: "copy" })
      .png()
      .toBuffer(),
    left: (i % cell.across) * cell.wide,
    top: Math.floor(i / cell.across) * cell.high,
  });
}
await sharp({
  create: {
    width: 1024,
    height: Math.ceil(countries.length / cell.across) * cell.high,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(parts)
  .webp({ lossless: true })
  .toFile(new URL("embassy-flags.webp", root).pathname);
await writeFile(
  new URL("../draw/blocks/flag-atlas.json", here),
  JSON.stringify(
    {
      width: 1024,
      height: Math.ceil(countries.length / cell.across) * cell.high,
      cell,
      countries,
      source,
      license: "MIT",
    },
    null,
    2,
  ),
);
try {
  await readFile(new URL("flags/LICENSE", here));
} catch {
  const license = await fetch(`${source}LICENSE`);
  if (!license.ok) throw Error("license");
  await writeFile(new URL("flags/LICENSE", here), await license.text());
}
