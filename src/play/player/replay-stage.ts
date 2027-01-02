import * as THREE from "three";
import { input } from "../../base/core/controls.ts";
import { onHappen } from "../../base/core/game-events.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { show } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { settle, time } from "../../base/replay/fixed-page.ts";
import { ring, ringAll } from "../../base/replay/timers.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import { lost } from "../../life/traffic/vehicle-weight.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { chute } from "../../place/sport/ice-cross/track-lane.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { glass } from "../drinking/drink-state.ts";
import { SOBER } from "../drinking/rules.ts";
import { sky } from "../flying/balloon-controls.ts";
import { tricks } from "../tricks/index.ts";
import { taken, worn } from "./current-vehicle.ts";
import { leaving } from "./dismount-request.ts";
import { icy } from "./glide.ts";
import { hold } from "./held-item.ts";
import { player } from "./player.ts";
import { powers } from "./powers.ts";
import { type Plot, provingGround } from "./replay-land.ts";
import { blur, key, pad } from "./replay-page.ts";
import { fade } from "./screen-fade.ts";
import { small } from "./shrink-state.ts";

type Spot = { x: number; y: number };
type Box = Spot & { z: number; tall: number; dx: number; dy: number; front: number; rear: number; wide: number };
interface Others {
  boxes: Box[];
  people: (Spot & { z: number })[];
  mall: Inside | null;
  paved: "smooth" | "rough" | null;
  clash: boolean;
}
type Ways = Parameters<typeof player>[0];

const DT = 1 / 60;

const ground = provingGround();

const waysOf = (
  others: Others,
  plot: Plot,
  camera: THREE.PerspectiveCamera,
  cut: Ways["fade"],
  walks: number[][],
): Ways => ({
  blocks: ground.blocks,
  land: ground.land,
  camera,
  mall: () => others.mall,
  rides: () => others.boxes,
  named: () => "sedan",
  yields: () => 0.6,
  clashes: () => (others.clash ? { vx: -2, vy: 1, spin: 1.5 } : null),
  decks: { count: 0, old: new Float32Array(), today: new Float32Array() } as Ways["decks"],
  people: () => others.people,
  walks: Promise.resolve(walks),
  far: () => plot.level ?? 60,
  ready: () => true,
  fade: cut,
  ice: (x, y) => plot.ice?.(x, y) ?? null,
  paved: () => others.paved,
  foots: () => plot.level ?? 60,
});

const forget = (): void => {
  ringAll();
  blur();
  pad.on = false;
  pad.axes.fill(0);
  for (const b of pad.buttons) b.value = 0;
  input.read(false);
  input.read(false);
  input.walks();
  taken.now = taken.near = null;
  Object.assign(worn, { now: 0, harm: undefined, flat: false });
  Object.assign(lost, { ride: null, kilos: 0 });
  Object.assign(jet, { now: null, left: [], blasts: [], soots: [] });
  Object.assign(sky, { asks: null, up: false, burns: false, other: false });
  Object.assign(small, { sat: null, led: null });
  Object.assign(powers, { up: 0, giggles: 0, sneeze: null, holds: false, blows: null });
  Object.assign(hold, { now: null, down: false, astride: null, mount: null });
  Object.assign(offered, { carried: false, within: false, boards: false });
  leaving.brake = null;
  icy.at = () => null;
  icy.rides = null;
  chute.lane = () => null;
  chute.skates = () => null;
  glass.set(SOBER);
  tricks.misses();
  show("notice", { symbol: "", says: "" });
};

export interface Opening {
  plot?: Plot;
  at: Spot;
  look?: number;
  settings?: Parameters<typeof world.set>[0];
  snow?: number;
  walks?: number[][];
}

export const staged = async ({ plot = {}, at, look = 0, settings, snow = 0, walks = [] }: Opening) => {
  forget();
  world.set({
    ride: "walk",
    fly: "arms",
    camera: "eyes",
    style: "today",
    game: "none",
    who: { ...world.get().who, age: "adult" },
    ...settings,
  });
  uni.uSeason.value.x = snow;
  uni.uWet.value = uni.uIce.value = 0;
  Object.assign(me, { x: at.x, y: at.y, look, tilt: 0.1, lift: 0, dream: 0, indoors: null });
  ground.lay(plot, at.x, at.y);
  const camera = new THREE.PerspectiveCamera(68, 1.6, 0.12, 2600),
    cut = fade({ width: 1, height: 1, after: () => {} } as HTMLCanvasElement),
    others: Others = { boxes: [], people: [], mall: null, paved: "smooth", clash: false },
    events: unknown[] = [],
    notes: unknown[] = [],
    walker = player(waysOf(others, plot, camera, cut, walks));
  camera.position.set(at.x, 62, -at.y);
  const deaf = onHappen((e) => events.push([e.what, e.kind, e.much]));
  for (let turns = 0; !walker.streets(); turns += 1) {
    if (turns > 2000) throw new Error("the streets never arrived");
    await settle(() => {
      time.ms += 20;
      ring();
    });
  }
  const stage = {
    walker,
    camera,
    others,
    events,
    notes,
    plot,
    close: deaf,
    note: (what: string, value: unknown): void => {
      stage.notes.push([what, value]);
    },
    run: (): void => {
      time.ms += DT * 1000;
      uni.uT.value += DT;
      ring();
      walker.step(DT);
      cut.drawn(time.ms);
    },
    down: (...codes: string[]): void => {
      for (const code of codes) key("keydown", code);
    },
    up: (...codes: string[]): void => {
      for (const code of codes) key("keyup", code);
    },
    stick: (x: number, y: number, lookX = 0, lookY = 0): void => {
      pad.on = true;
      pad.axes.splice(0, 4, x, -y, lookX, -lookY);
    },
    button: (k: number, value: number): void => {
      pad.on = true;
      pad.buttons[k].value = value;
    },
  };
  return stage;
};
export type Stage = Awaited<ReturnType<typeof staged>>;
