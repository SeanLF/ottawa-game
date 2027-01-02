import { existsSync } from "node:fs";
import { MINE } from "../../life/people/player-model.ts";
import { bare } from "../games/zombies/bake-bare-arms.ts";
import { armsIn, choices } from "./appearance-recipe.ts";

const [out] = process.argv.slice(2);
for (const [name, id] of [
  ["arms-5-finger", MINE.person],
  ...[...new Set(choices.tops.woman.map(armsIn))].map((id) => [`arms-6-finger-${id}`, id]),
]) {
  if (existsSync(`${out}/${name}.glb`))
    throw new Error(`${name} is there already and the page may read it: choose a new name here and in the game`);
  await bare(id, "finger", out, name);
}
