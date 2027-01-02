import { existsSync } from "node:fs";
import { bare } from "../games/zombies/bake-bare-arms.ts";
import { armsIn, choices } from "./appearance-recipe.ts";

const [out, only] = process.argv.slice(2);
for (const id of new Set(choices.tops.woman.map(armsIn).filter((id) => !only || id === only)))
  for (const holds of ["short", "long"] as const) {
    const name = `arms-6-${holds}-${id}`;
    if (existsSync(`${out}/${name}.glb`))
      throw new Error(`${name} is there already and the page may read it: choose a new name here and in the game`);
    await bare(id, holds, out, name);
  }
