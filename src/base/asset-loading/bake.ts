import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import sharp from "sharp";
import { bleed, masked } from "../../place/nature/plants/alpha-pixels.ts";
import { filtered, holds, nudged } from "./alpha-coverage.ts";
import { DIRECT, HOME } from "./packed-folders.ts";
import { LIST, type PackedRow } from "./texture-list.ts";

type Picture = { data: Uint8ClampedArray; wide: number; tall: number };
const [ktx, models, ...only] = process.argv.slice(2),
  SEEN = 100,
  SHARE = 0.01,
  ROUNDS = 40,
  STRONGER = 5,
  SMALLEST = 16,
  NEAR = 32.8,
  OFF = 1,
  WHOLE = 255;
const home = `${models}/${HOME}`;
const pathOf = (file: string) =>
  file.startsWith("models/") ? `${models}/${file.slice("models/".length)}` : `public/${file}`;
const read = async (
  { file, top = 0 }: { file: string; top?: number },
  { size, tall = size, flip }: Pick<PackedRow, "size" | "tall" | "flip">,
) => {
  let picture = sharp(pathOf(file)).ensureAlpha();
  if (size) picture = picture.extract({ left: 0, top, width: size, height: tall ?? size });
  if (flip) picture = picture.flip();
  const { data, info } = await picture.raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8ClampedArray(data), wide: info.width, tall: info.height };
};
const nearness = async (pages: Picture[], out: string, work: string, raw: boolean) => {
  let worst = Infinity;
  for (const [k, { data }] of pages.entries()) {
    const file = `${work}/back-${k}.png`;
    execFileSync(ktx, [
      "extract",
      ...(raw ? [] : ["--transcode", "rgba8"]),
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
const SRGB = ["--assign-tf", "srgb", "--assign-primaries", "bt709"];
const levelOf = async (file: string, level: number, to: string): Promise<Uint8ClampedArray> => {
  execFileSync(ktx, ["extract", "--level", String(level), file, to]);
  return new Uint8ClampedArray(await sharp(to).ensureAlpha().raw().toBuffer());
};
const direct = async (page: string, wide: number, cuts: number[], out: string, work: string): Promise<void> => {
  const plain = `${work}/plain.ktx2`,
    levels = Array.from({ length: Math.log2(wide) + 1 }, (_, k) => k),
    fileOf = (k: number) => `${work}/level-${k}.png`,
    put = (k: number, data: Uint8ClampedArray) =>
      sharp(data, { raw: { width: wide >> k, height: wide >> k, channels: 4 } })
        .png({ palette: false })
        .toFile(fileOf(k));
  execFileSync(ktx, [
    "create",
    "--format",
    "R8G8B8A8_SRGB",
    ...SRGB,
    "--generate-mipmap",
    "--mipmap-filter",
    "box",
    page,
    plain,
  ]);
  const from = await Promise.all(levels.map((k) => levelOf(plain, k, fileOf(k)))),
    given = [...from];
  for (let round = 0; ; round += 1) {
    execFileSync(ktx, [
      "create",
      "--format",
      "ASTC_4x4_SRGB_BLOCK",
      ...SRGB,
      "--levels",
      String(levels.length),
      "--astc-quality",
      "exhaustive",
      "--zstd",
      "18",
      ...levels.map(fileOf),
      out,
    ]);
    const back = await Promise.all(levels.map((k) => levelOf(out, k, `${work}/back-${k}.png`))),
      loose = levels.filter((k) => !holds(from[k], back[k], cuts, SHARE));
    if (!loose.length) {
      const tinted = levels.filter((k) => {
        if (wide >> k < SMALLEST) return false;
        const { db, off } = filtered(from[k], back[k], wide >> k, cuts[0]);
        return db < NEAR || Math.abs(off) > OFF;
      });
      if (!tinted.length) return;
      rmSync(out);
      throw new Error(`${page}: the colour is not kept on levels ${tinted.join()}`);
    }
    if (round === ROUNDS) {
      rmSync(out);
      throw new Error(`${page}: the cut-off does not hold on levels ${loose.join()}`);
    }
    for (const k of loose) {
      given[k] = nudged(given[k], from[k], back[k], cuts, 1 + (round % STRONGER));
      await put(k, given[k]);
    }
  }
};
mkdirSync(home, { recursive: true });
mkdirSync(`${models}/${DIRECT}`, { recursive: true });
let before = 0,
  after = 0;
for (const row of LIST) {
  const { id, colour, pages, edges, fine = false, squeeze = fine ? 0 : 1, cuts, beside } = row,
    out = beside ? `public/${id.replace("-", "/")}.ktx2` : `${models}/${cuts ? DIRECT : HOME}/${id}.ktx2`;
  if (only.length && !only.includes(id)) continue;
  if (existsSync(out)) {
    console.log(id, "is there already");
    continue;
  }
  const work = mkdtempSync(".try/pack/"),
    made: Picture[] = [];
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
  if (cuts) await direct(`${work}/1.png`, made[0].wide, cuts, out, work);
  else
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
  const files = [
      ...new Set(pages.flatMap(({ file, mask }) => [file, mask].filter((name): name is string => Boolean(name)))),
    ],
    was = files.reduce((sum, file) => sum + readFileSync(pathOf(file)).length, 0),
    now = statSync(out).size;
  before += was;
  after += now;
  console.log(
    id,
    `${made.length} x ${made[0].wide} x ${made[0].tall}`,
    `${(was / 1e3).toFixed(0)} KB > ${(now / 1e3).toFixed(0)} KB`,
    `${(await nearness(made, out, work, Boolean(cuts))).toFixed(1)} dB`,
  );
  rmSync(work, { recursive: true });
}
console.log(`${(before / 1e6).toFixed(1)} MB > ${(after / 1e6).toFixed(1)} MB`);
