import { existsSync } from "node:fs";
import { bare } from "../games/zombies/bare.mjs";
import { MINE } from "../people/mine.ts";
import { armsIn, choices } from "./recipe.ts";

/** The arms with a finger gun, for his and her own eyes. Run: node src/you/bake-fingers.mjs <folder of the models> */
const [out] = process.argv.slice(2);
for (const [name, id] of [
  ["arms-5-finger", MINE.person],
  ...[...new Set(choices.tops.woman.map(armsIn))].map((id) => [`arms-6-finger-${id}`, id]),
]) {
  if (existsSync(`${out}/${name}.glb`))
    throw new Error(`${name} is there already and the page may read it: choose a new name here and in the game`);
  await bare(id, "finger", out, name);
}
