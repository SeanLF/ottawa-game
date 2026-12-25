import { existsSync } from "node:fs";
import { bare } from "../games/zombies/bare.mjs";
import { isHers } from "./fit.ts";
import { ids } from "./people.ts";

/** The bare arms of each woman he can be, for her own eyes with a gun. Run: node src/you/bake-arms.mjs <folder of the models> [person] */
const [out, only] = process.argv.slice(2);
for (const id of ids.filter((id) => isHers(id) && (!only || id === only))) for (const holds of ["short", "long"]) {
  const name = `arms-6-${holds}-${id}`;
  if (existsSync(`${out}/${name}.glb`)) throw new Error(`${name} is there already and the page may read it: choose a new name here and in the game`);
  await bare(id, holds, out, name);
}
