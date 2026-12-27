// @ts-nocheck
import { readFileSync, writeFileSync } from "node:fs";
import { bodyOf, half, keptOf } from "./body.ts";
import { cell } from "./pose.ts";
import { SEAT, sitter } from "./sitting.ts";

/** How he sits himself, for seats of several heights, with one moment of standing before them: `node src/people/sits.ts <folk folder>`. */
const [folk] = process.argv.slice(2),
  HEIGHTS = [0.32, 0.38, SEAT, 0.52, 0.6],
  KINDS = ["sit", "sit", "sit", "phone"],
  WAYS = [0, 1, 2, 0],
  {
    acts: {
      stand: [first],
    },
    bones,
  } = JSON.parse(readFileSync(`${folk}/me.json`, "utf8")),
  body = bodyOf("Male_Adult_08"),
  kept = keptOf(body.names).map((n) => body.names.indexOf(n)),
  raw = readFileSync(`${folk}/me.bones`),
  cells = new Uint16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2),
  wide = kept.length * 12;
if (kept.length !== (Array.isArray(bones) ? bones.length : bones)) throw new Error("another skeleton than me.json");
const rows = [cells.slice(first * wide, (first + 1) * wide)];
for (const high of HEIGHTS) {
  const { pose } = sitter(body, high, 0.045);
  KINDS.forEach((kind, k) => {
    const p = pose(kind, WAYS[k]);
    rows.push(
      Uint16Array.from(
        kept.flatMap((q) => cell(body, p, q)),
        half,
      ),
    );
  });
}
const out = new Uint16Array(rows.length * wide);
rows.forEach((r, k) => {
  out.set(r, k * wide);
});
writeFileSync(`${folk}/me-sits-2.bones`, out);
console.log(rows.length, "rows", out.byteLength, "bytes");
