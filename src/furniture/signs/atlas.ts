import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SignRow } from "./index.ts";

const here = new URL("./", import.meta.url),
  root = new URL("../../../public/", here),
  cache = await mkdtemp(join(tmpdir(), "road-signs-")),
  conf = join(cache, "fonts.conf");
await mkdir(new URL("cache/", `file://${cache}/`), { recursive: true });
await writeFile(
  conf,
  `<?xml version="1.0"?><fontconfig><dir>${here.pathname}</dir><cachedir>${join(cache, "cache")}</cachedir></fontconfig>`,
);
process.env.FONTCONFIG_FILE = conf;
const { default: sharp } = await import("sharp");
const { signs }: { signs: SignRow[] } = JSON.parse(await readFile(new URL("signs.json", here), "utf8"));
const cell = { across: 4, wide: 256, high: 256, edge: 0 },
  textOf = (svg: string) => svg.match(/<text\b[^>]*>.*?<\/text>/g) ?? [],
  moveText = (svg: string, dx: number, dy: number): string =>
    svg.replace(/<text\b([^>]*)>/g, (all, attrs: string) => {
      const next = attrs
        .replace(/\bx="([\d.-]+)"/, (_, v: string) => `x="${(Number(v) + dx).toFixed(2)}"`)
        .replace(/\by="([\d.-]+)"/, (_, v: string) => `y="${(Number(v) + dy).toFixed(2)}"`);
      return `<text${next}>`;
    }),
  inkBox = (data: Buffer, width: number, height: number) => {
    let minX = width,
      minY = height,
      maxX = -1,
      maxY = -1;
    for (let y = 0; y < height; y += 1)
      for (let x = 0; x < width; x += 1) {
        if (data[(y * width + x) * 4 + 3] <= 8) continue;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    return maxX < 0 ? null : { x: (minX + maxX + 1) / 2, y: (minY + maxY + 1) / 2 };
  },
  bounds = async (svg: string) => {
    const { data, info } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return inkBox(data, info.width, info.height);
  },
  wordLayer = (svg: string) => {
    const head = /^<svg\b[^>]*>/.exec(svg)?.[0] ?? "";
    return `${head}${textOf(svg).join("")}</svg>`;
  };
const parts = [];
for (const [k, row] of signs.entries()) {
  const path = new URL(row.file, here);
  let svg = await readFile(path, "utf8");
  const words = textOf(svg);
  let word: { x: number; y: number } | null = null;
  if (words.length) {
    for (let tries = 0; tries < 4; tries += 1) {
      const found = await bounds(wordLayer(svg));
      if (!found) break;
      const dx = row.plate[0] - found.x,
        dy = row.plate[1] - found.y;
      if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) break;
      svg = moveText(svg, dx, dy);
    }
    await writeFile(path, svg);
    word = await bounds(wordLayer(svg));
  }
  row.cell = k;
  row.word = word ? [word.x, word.y] : null;
  parts.push({
    input: await sharp(Buffer.from(svg)).resize(cell.wide, cell.high).png().toBuffer(),
    left: (k % cell.across) * cell.wide,
    top: Math.floor(k / cell.across) * cell.high,
  });
}
const height = Math.ceil(signs.length / cell.across) * cell.high;
await sharp({
  create: { width: cell.across * cell.wide, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
})
  .composite(parts)
  .webp({ lossless: true })
  .toFile(new URL("road-signs.webp", root).pathname);
await writeFile(
  new URL("atlas.json", here),
  JSON.stringify(
    {
      width: cell.across * cell.wide,
      height,
      cell,
      font: {
        family: "Jost",
        file: "Jost-500-Medium.ttf",
        licence: "SIL Open Font License 1.1",
        licenceFile: "Jost-OFL.txt",
      },
      signs,
    },
    null,
    2,
  ),
);
