import { bake } from "../../people/bakes.mjs";
import { ACTS, undead } from "./poses.ts";

bake("undead-4", ACTS, undead, ...process.argv.slice(2, 4));
