import { existsSync } from "node:fs";
import { bare } from "../games/zombies/bare.mjs";
import { armsIn, choices } from "./recipe.ts";

/** The bare arms that go with each top of the women, for her own eyes with a gun. Run: node src/you/bake-arms.mjs <folder of the models> [person] */
const [out, only] = process.argv.slice(2);
for (const id of new Set(choices.tops.woman.map(armsIn).filter((id) => !only || id === only)))
  for (const holds of ["short", "long"]) {
    const name = `arms-6-${holds}-${id}`;
    if (existsSync(`${out}/${name}.glb`))
      throw new Error(`${name} is there already and the page may read it: choose a new name here and in the game`);
    await bare(id, holds, out, name);
  }
