import { ACTS as FEARS, alarmed } from "./alarmed.ts";
import { bake } from "./bakes.mjs";
import { ACTS as GLIDES, glider } from "./gliding.ts";

const [which, folk, out] = process.argv.slice(2), packs = { alarmed: ["alarmed-1", FEARS, alarmed], gliding: ["gliding-1", GLIDES, glider] };
bake(...packs[which], folk, out);
