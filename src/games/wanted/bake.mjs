import { bake } from "../../people/bakes.mjs";
import { ACTS, officer } from "./poses.ts";

bake("officer-1", ACTS, officer, ...process.argv.slice(2, 4));
