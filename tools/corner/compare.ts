import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { webkit } from "playwright";
import { z } from "zod";
import sharp, { type OverlayOptions } from "sharp";
import limits from "./check.json" with { type: "json" };
import { drawer, WORKSHOP } from "./drawer.ts";
import type { Shot } from "./page.ts";

const out = process.argv[2] ?? join(WORKSHOP, "run/corner"),
  { wide, high, ratio } = limits.compare,
  shot = z.object({
    name: z.string(),
    look: z.enum(["today", "dream", "night", "old", "old night"]),
    zoom: z.number(),
    at: z.tuple([z.number(), z.number()]),
  }),
  shots = z.array(shot).parse(limits.compare.shots),
  paces = z.array(shot.extend({ wide: z.number(), high: z.number() })).parse(limits.compare.paces),
  wrong: string[] = [];
mkdirSync(out, { recursive: true });
const grey = async (picture: Buffer): Promise<Buffer> =>
  sharp(picture).resize(wide, high, { fit: "fill" }).removeAlpha().greyscale().blur(1.2).raw().toBuffer();
const one = await drawer(),
  parts: OverlayOptions[] = [],
  W = wide * ratio + 12,
  H = high * ratio + 12;
try {
  for (const [row, s] of shots.entries()) {
    const now: Shot = { ...s, wide, high, ratio },
      theirs = await one.engine(now),
      mine = await one.ours(now),
      [a, b] = await Promise.all([grey(theirs.picture), grey(mine.picture)]),
      apart = a.reduce((n, v, k) => n + Math.abs(v - b[k]), 0) / a.length,
      line = `${s.name} ${s.look} ${s.zoom}: grey ${apart.toFixed(2)}, place ${theirs.off.toFixed(3)}`;
    console.log(line);
    if (apart > limits.most.grey || theirs.off > limits.most.place) wrong.push(line);
    const column = Math.floor(row / 6) * 2;
    for (const [k, picture] of [theirs.picture, mine.picture].entries())
      parts.push({ input: picture, left: (column + k) * W, top: (row % 6) * H });
  }
  if (one.wrong.length) wrong.push(...one.wrong.slice(0, 3));
} finally {
  await one.end();
}
await sharp({
  create: { width: W * 2 * Math.ceil(shots.length / 6), height: H * 6, channels: 3, background: "#888" },
})
  .composite(parts)
  .png()
  .toFile(join(out, "compare.png"));
const phone = await drawer(webkit);
try {
  for (const s of paces) {
    const { paced } = await phone.ours({ ...s, ratio }, 40);
    console.log(
      `${s.name} ${s.look} ${s.zoom} ${s.wide}x${s.high}: paint ${paced.paint.toFixed(1)} ms, reading ${paced.pack.toFixed(0)} ms, lines ${(paced.bytes / 1e3).toFixed(0)} KB`,
    );
    if (paced.paint > limits.most.paint) wrong.push(`${s.name} paints in ${paced.paint.toFixed(1)} ms`);
  }
} finally {
  await phone.end();
}
for (const line of wrong) console.error("WRONG", line);
process.exitCode = wrong.length ? 1 : 0;
