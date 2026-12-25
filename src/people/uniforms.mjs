import { existsSync, statSync, writeFileSync } from "node:fs";
import { writer } from "../../glb.mjs";
import { lighter, winter } from "./coats.mjs";
import { io } from "./source.mjs";
import table from "./wardrobe.json" with { type: "json" };

const to = process.argv[3], NAME = "serge-1", write = writer(io, true), skulls = {};
if (existsSync(`${to}/${NAME}.json`)) throw new Error(`${NAME} is there already and the page may read it: choose a new name here and in the game`);
for (const id of table.officers) {
  const m = winter(id, table.uniform);
  skulls[id] = { skull: m.skull };
  for (const [level, goal, error, loose] of [["near", 8000, 0.01, false], ["far", 1700, 0.2, true]]) { const path = `${to}/${id}-${NAME}-${level}.glb`; console.log(id, level, await write(path, m.at, m.up, m.extra, lighter(m, goal, error, loose)), "triangles", statSync(path).size, "bytes"); }
}
writeFileSync(`${to}/${NAME}.json`, JSON.stringify(skulls));
