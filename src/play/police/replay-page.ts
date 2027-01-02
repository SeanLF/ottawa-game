import { fixTimers } from "../../base/replay/timers.ts";
import { page as streets } from "../../life/traffic/replay-page.ts";

export const beacons: { now: unknown[]; ring: unknown } = { now: [], ring: null };

const SHAMS: Record<string, string> = {
  "src/interface/hud/beacon-state.ts": "export const lights = globalThis.replayBeacons;",
  "src/place/buildings/old-town/horse-teams.ts": `export const teams = async () => ({
    harness: (drawn, chance) => ({ sits: drawn.at.map((_, k) => ({ who: Math.floor(chance() * 8), own: k })), turn: 0, fell: 0, gone: false, gait: { now: "walk", stride: 0 }, x: 0, y: 0, z: 0, face: 0 }),
    show: (team, drawn, place, v, face, x, y, z, dt) => { team.gait.stride += v * dt; Object.assign(team, { x, y, z, face }); },
    loosen: (team, way) => ({ horse: { kind: 3, x: team.x, y: team.y, z: team.z, face: way }, people: team.sits.map(({ who }) => "driver " + who) }),
  });`,
  "src/play/rides/engine-sound.ts": `export const voiceOf = (kind, make) => [kind, make?.name];
    export const hum = () => ({ step: (...now) => globalThis.replaySaid(["engine", ...now]) });`,
  "src/interface/command-wheel/pictures.ts": "export const pictureOf = () => undefined;",
  "src/play/police/sounds.ts": `export const whistle = () => new Proxy({}, {
    get: (_, name) => (...args) => globalThis.replaySaid([name, ...args]),
  });`,
  "src/play/police/sidearms.ts": `export const AIMS = 0.5;
    export const sidearms = async () => (all) => globalThis.replaySaid(["armed", all.map((one) => one.fired)]);`,
};

export const page = (seed: number): void => {
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { getGamepads: () => [] } });
  fixTimers();
  Object.assign(globalThis, { replayBeacons: beacons });
  streets(seed, SHAMS);
  Object.assign(document, { documentElement: { dataset: {}, style: { setProperty: () => {} } } });
};
