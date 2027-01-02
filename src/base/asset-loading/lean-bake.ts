import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { read } from "three/examples/jsm/libs/ktx-parse.module.js";

const here = dirname(fileURLToPath(import.meta.url)),
  models = process.argv[2],
  { tablet } = JSON.parse(readFileSync(join(here, "../quality/levels.json"), "utf8"));
if (!models) throw new Error("node src/base/asset-loading/lean-bake.ts <folder of the models>");
const made: [string, number, number][] = [],
  WIDTH = 20,
  LEVELS = 40,
  INDEX = 80,
  ENTRY = 24,
  ZSTD = 2;
for (const folder of ["packed-1", "folk", "feasts"]) {
  mkdirSync(join(models, "lean", folder), { recursive: true });
  for (const name of readdirSync(join(models, folder))
    .filter((f) => f.endsWith(".ktx2"))
    .sort()) {
    const from = readFileSync(join(models, folder, name)),
      sheet = read(new Uint8Array(from)),
      wide = sheet.pixelWidth >> 1,
      tall = sheet.pixelHeight >> 1;
    if (
      sheet.supercompressionScheme !== ZSTD ||
      sheet.levels.length < 2 ||
      Math.max(sheet.pixelWidth, sheet.pixelHeight) <= tablet.minHalveSize ||
      wide % 4 ||
      tall % 4
    )
      continue;
    const levels = sheet.levels.length,
      at = (n: number) => Number(from.readBigUInt64LE(INDEX + n * ENTRY)),
      ends = at(0);
    if (sheet.levels.some((_, n) => n && at(n) >= ends))
      throw new Error(`${name} does not keep its largest picture last`);
    const lean = Buffer.from(from.subarray(0, ends));
    lean.copyWithin(INDEX, INDEX + ENTRY, INDEX + levels * ENTRY);
    lean.writeUInt32LE(wide, WIDTH);
    lean.writeUInt32LE(tall, WIDTH + 4);
    lean.writeUInt32LE(levels - 1, LEVELS);
    const back = read(new Uint8Array(lean));
    if (
      back.levels.length !== levels - 1 ||
      back.levels.some((l, n) => l.levelData.byteLength !== sheet.levels[n + 1].levelData.byteLength)
    )
      throw new Error(`${name} does not read back`);
    writeFileSync(join(models, "lean", folder, name), lean);
    made.push([`/models/lean/${folder}/${name}`, from.length, lean.length]);
  }
}
writeFileSync(
  join(here, "lean.json"),
  `${JSON.stringify(
    made.map(([url]) => url),
    null,
    1,
  )}\n`,
);
console.log(
  made.length,
  "pictures",
  made.reduce((n, m) => n + m[1], 0),
  "->",
  made.reduce((n, m) => n + m[2], 0),
  "bytes",
);
