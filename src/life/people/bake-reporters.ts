import { lesson } from "./held-pose-baker.ts";
import { ASKS } from "./reporter-animations.ts";

const [folk, out = folk] = process.argv.slice(2);
lesson("press-1", folk, out, ASKS);
