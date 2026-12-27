// @ts-nocheck
import { existsSync, statSync, writeFileSync } from "node:fs";
import { writer } from "../../tools/models/glb.ts";
import { lighter, winter } from "./coats.ts";
import { io } from "./source.ts";
import table from "./wardrobe.json" with { type: "json" };

/** Uniforms, and with a list of people the same one for each of them as a costume, seen from close by only. Run: node src/people/uniforms.ts <folder of the people> <out folder> <suit> [person ...] */
const [to, NAME, ...others] = process.argv.slice(3),
  suit = table.suits[NAME],
  write = writer(io, true),
  skulls = {};
if (!others.length && existsSync(`${to}/${NAME}.json`))
  throw new Error(`${NAME} is there already and the page may read it: choose a new name here and in the game`);
for (const id of others.length ? others : suit.bodies) {
  const m = winter(id, suit.row);
  skulls[id] = { skull: m.skull };
  for (const [level, goal, error, loose] of [
    ["near", 8000, 0.01, false],
    ["far", 1700, 0.2, true],
  ].slice(0, others.length ? 1 : 2)) {
    const path = `${to}/${id}-${NAME}-${level}.glb`;
    console.log(
      id,
      level,
      await write(path, m.at, m.up, m.extra, lighter(m, goal, error, loose)),
      "triangles",
      statSync(path).size,
      "bytes",
    );
  }
}
if (others.length) console.log(JSON.stringify(skulls));
else writeFileSync(`${to}/${NAME}.json`, JSON.stringify(skulls));
