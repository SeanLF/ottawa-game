import { fixPage } from "../../../base/replay/fixed-page.ts";
import { fixTimers } from "../../../base/replay/timers.ts";
import { standIns } from "./replay-stand-ins.ts";

const SHAMS: Record<string, string> = {
  "src/play/games/zombies/melee-sounds.ts": `export const noise = () => new Proxy({}, {
    get: (_, name) => (...args) => globalThis.replayArms.say(["sound", name, ...args]),
  });`,
  "src/play/games/zombies/weapon-rack.ts": "export const rack = (range) => globalThis.replayArms.rack(range);",
  "src/play/games/zombies/supply-crates.ts": "export const tins = () => globalThis.replayArms.tins();",
  "src/play/games/objective-marker.ts": "export const marker = () => globalThis.replayArms.marker();",
  "src/interface/hud/beacon-state.ts": "export const lights = globalThis.replayArms.lights;",
  "src/play/shops/owned-items.ts": "export const kit = globalThis.replayArms.kit;",
  "src/place/street/street-life/danger-state.ts": `const say = (...what) => globalThis.replayArms.say(what);
    export const mood = () => ({ notice: 0 });
    export const clearDanger = () => say("danger cleared");
    export const endDanger = () => say("danger ends");
    export const warnOf = (all) => say("warned", all.map((b) => [b.x, b.y]));
    export const nearDanger = () => false;`,
};

export const page = (seed: number): void => {
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { getGamepads: () => [] } });
  fixTimers();
  Object.assign(globalThis, { replayArms: standIns(), innerWidth: 1200, innerHeight: 800 });
  fixPage({
    seed,
    start: Date.UTC(2026, 6, 1, 16),
    shams: SHAMS,
    read: (url) => {
      throw new Error(`the zombies asked for ${url}`);
    },
  });
  Object.assign(document, { documentElement: { dataset: {}, style: { setProperty: () => {} } } });
};
