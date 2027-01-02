import { lesson } from "./held-pose-baker.ts";
import { MADE, nightly, WALKS } from "./nightlife-animations.ts";

const [folk, out = folk] = process.argv.slice(2);
lesson("night-1", folk, out, WALKS, MADE, nightly, "grown");
