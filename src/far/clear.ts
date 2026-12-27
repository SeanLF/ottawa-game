// @ts-nocheck
/** Takes boxes out of the outer city where a model of ours stands: node src/far/clear.ts /full/path/grow. It writes new files beside the old ones, because the live page reads those. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import cleared from "./cleared.json" with { type: "json" };

const home = `${process.argv[2]}/page/models/far/`,
  SIDE = 4096,
  MARGIN = 2048,
  UNIT = 8,
  CELL = 512,
  TABLE = 512,
  WORDS = 12,
  NEAR = 0.6,
  index = JSON.parse(readFileSync(`${home}pieces-${cleared.from}.json`)),
  left = new Set(cleared.boxes);
const pathOf = (e, edition = e[11]) => `${home}wide_${e[0]}_${e[1]}${edition ? `-${edition}` : ""}.bin`;
for (const e of index.wide) {
  const [a, b, lines, , land, hard, houses] = e,
    ox = a * SIDE - MARGIN,
    oy = b * SIDE - MARGIN,
    mine = [...left].filter(([x, y]) => x >= a * SIDE && x < (a + 1) * SIDE && y >= b * SIDE && y < (b + 1) * SIDE);
  if (!mine.length) continue;
  const raw = gunzipSync(readFileSync(pathOf(e))),
    cells = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (SIDE / CELL) ** 2 * 2)),
    from = (cells.length + lines * 6 + land * 2 + hard * 4) * 2,
    size = Math.ceil(houses / TABLE) * TABLE * WORDS * 2,
    table = new Uint16Array(raw.buffer.slice(raw.byteOffset + from, raw.byteOffset + from + size)),
    made = new Uint16Array(table.length),
    many = new Uint16Array(cells.length);
  let kept = 0;
  for (let c = 0, k = 0; c < cells.length; c += 1)
    for (const end = k + cells[c]; k < end; k += 1) {
      const row = table.subarray(k * WORDS, (k + 1) * WORDS),
        gone = mine.find(([x, y]) => Math.hypot(ox + row[0] / UNIT - x, oy + row[1] / UNIT - y) < NEAR);
      if (gone) {
        left.delete(gone);
        continue;
      }
      made.set(row, kept * WORDS);
      many[c] += 1;
      kept += 1;
    }
  if (Math.ceil(kept / TABLE) !== Math.ceil(houses / TABLE))
    throw new Error("the table of houses gets shorter: its place in the picture of all houses would move");
  const out = Buffer.from(raw);
  Buffer.from(many.buffer).copy(out, 0);
  Buffer.from(made.buffer).copy(out, from);
  if (existsSync(pathOf(e, cleared.to))) console.error("written again", pathOf(e, cleared.to));
  writeFileSync(pathOf(e, cleared.to), gzipSync(out, { level: 9 }));
  e[6] = kept;
  e[11] = cleared.to;
  console.error(`wide ${a} ${b}: ${houses - kept} boxes taken out`);
}
if (left.size) throw new Error(`no box at ${JSON.stringify([...left])}`);
writeFileSync(`${home}pieces-${cleared.to}.json`, JSON.stringify(index));
