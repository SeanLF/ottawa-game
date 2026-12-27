// @ts-nocheck
/** Packs the pictures of list.ts for the chip: `node src/packed/bake.ts <ktx> <folder with models> [id ...]`. `ktx` is the command line tool of KTX-Software 4.4. */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import sharp from "sharp";
import { bleed, masked } from "../green/pixels.ts";
import { HOME } from "./home.ts";
import { LIST } from "./list.ts";

const [ktx, models, ...only] = process.argv.slice(2),
  SEEN = 100,
  WHOLE = 255;
const home = `${models}/${HOME}`;
const pathOf = (file) => (file.startsWith("models/") ? `${models}/${file.slice("models/".length)}` : `public/${file}`);
const read = async ({ file, top = 0 }, { size, tall = size, flip }) => {
  let picture = sharp(pathOf(file)).ensureAlpha();
  if (size) picture = picture.extract({ left: 0, top, width: size, height: tall });
  if (flip) picture = picture.flip();
  const { data, info } = await picture.raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8ClampedArray(data), wide: info.width, tall: info.height };
};
/** How far the packed picture is from the plain one where it can be seen, in decibels, for the worst page. */
const nearness = async (pages, out, work) => {
  let worst = Infinity;
  for (const [k, { data }] of pages.entries()) {
    const file = `${work}/back-${k}.png`;
    execFileSync(ktx, [
      "extract",
      "--transcode",
      "rgba8",
      "--level",
      "0",
      ...(pages.length > 1 ? ["--layer", String(k)] : []),
      out,
      file,
    ]);
    const back = await sharp(file).ensureAlpha().raw().toBuffer();
    let off = 0,
      many = 0;
    for (let q = 0; q < data.length; q += 4)
      if (data[q + 3] > SEEN) {
        for (let p = 0; p < 4; p += 1) off += (data[q + p] - back[q + p]) ** 2;
        many += 4;
      }
    worst = Math.min(worst, 10 * Math.log10(WHOLE ** 2 / Math.max(1e-9, off / many)));
  }
  return worst;
};
mkdirSync(home, { recursive: true });
let before = 0,
  after = 0;
for (const row of LIST) {
  const { id, colour, pages, edges, fine = false, squeeze = fine ? 0 : 1 } = row,
    out = `${home}/${id}.ktx2`;
  if (only.length && !only.includes(id)) continue;
  if (existsSync(out)) {
    console.log(id, "is there already");
    continue;
  }
  const work = mkdtempSync(".try/pack/"),
    made = [];
  for (const page of pages) {
    const one = await read(page, row);
    if (page.mask) masked(one.data, (await read({ file: page.mask }, row)).data);
    if (edges) bleed(one.data);
    made.push(one);
    await sharp(one.data, { raw: { width: one.wide, height: one.tall, channels: 4 } })
      .png({ compressionLevel: 1 })
      .toFile(`${work}/${made.length}.png`);
  }
  const tone = colour
    ? ["--format", "R8G8B8A8_SRGB", "--assign-tf", "srgb"]
    : ["--format", "R8G8B8A8_UNORM", "--assign-tf", "linear"];
  execFileSync(
    ktx,
    [
      "create",
      ...tone,
      "--assign-primaries",
      "bt709",
      ...(made.length > 1 ? ["--layers", String(made.length)] : []),
      "--generate-mipmap",
      "--mipmap-filter",
      "box",
      "--encode",
      "uastc",
      "--uastc-quality",
      fine ? "4" : "2",
      ...(squeeze ? ["--uastc-rdo", "--uastc-rdo-l", String(squeeze)] : []),
      "--zstd",
      "18",
      ...made.map((_, k) => `${work}/${k + 1}.png`),
      out,
    ],
    { stdio: "inherit" },
  );
  const files = [...new Set(pages.flatMap(({ file, mask }) => [file, mask].filter(Boolean)))],
    was = files.reduce((sum, file) => sum + readFileSync(pathOf(file)).length, 0),
    now = statSync(out).size;
  before += was;
  after += now;
  console.log(
    id,
    `${made.length} x ${made[0].wide} x ${made[0].tall}`,
    `${(was / 1e3).toFixed(0)} KB > ${(now / 1e3).toFixed(0)} KB`,
    `${(await nearness(made, out, work)).toFixed(1)} dB`,
  );
  rmSync(work, { recursive: true });
}
console.log(`${(before / 1e6).toFixed(1)} MB > ${(after / 1e6).toFixed(1)} MB`);
