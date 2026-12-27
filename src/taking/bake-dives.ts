// @ts-nocheck
import { bake } from "../people/bakes.ts";
import { ACTS, diver } from "./dives.ts";

bake("tackle-1", ACTS, diver, ...process.argv.slice(2, 4));
