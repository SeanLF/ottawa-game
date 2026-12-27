import { z } from "zod";
import { hovers, lands as drops, rotor, turning } from "./rotor.ts";
import raw from "./run.json" with { type: "json" };
import type { Aero } from "./stunts.ts";

const much = z.number().positive();
/** Metres, seconds and radians. `lifts`: from this speed on it leaves the ground when he pulls up, and at `leaves` by itself while he gives it speed. `flare`: from this height down it catches itself, unless he dives at it steeper than `dives`. */
const craft = z
  .strictObject({
    ground: z.strictObject({
      gain: much,
      brake: much,
      rolls: much,
      back: much,
      turn: much,
      /** How much of a turn each m/s gives while it crawls. */ slow: much,
      grip: much,
      lifts: much,
      leaves: much,
      steps: much,
    }),
    air: z.strictObject({
      least: much,
      cruise: much,
      fast: much,
      most: much,
      gain: much,
      ease: much,
      turn: much,
      /** No turn is harder than so many times the weight. */ pulls: much,
      steep: much.max(1.3),
      noses: much,
      chases: much,
      bank: much.max(1.4),
      banks: much,
      ceiling: much,
      climbs: much,
      thin: z.strictObject({ from: much, to: much, faster: much }),
    }),
    landing: z.strictObject({ flare: much, soft: much, each: much, dives: much, hard: much }),
  })
  .refine(
    ({ ground: g, air: a }) => g.lifts < g.leaves && a.least < a.cruise && a.cruise < a.fast && a.fast <= a.most,
    "the speeds are out of order",
  );
export const crafts = z.strictObject({ heavy: craft, fighter: craft }).parse(raw);
export type Craft = keyof typeof crafts | "rotor";
/** The numbers of what has wings; a helicopter has its own in rotor.json. */
const winged = (craft: Craft): (typeof crafts)["heavy"] => crafts[craft === "rotor" ? "heavy" : craft];
export const { ground, air, landing } = crafts.heavy;

/** How the big plane goes. `v` in m/s along its nose, below 0 backwards; `lift` metres over what is below; `up` in m/s; `new` until it has climbed away from the runway. */
export interface Run {
  v: number;
  face: number;
  pitch: number;
  bank: number;
  lift: number;
  up: number;
  down: boolean;
  fresh: boolean /** He braked to a stop: it goes backwards only after he has let go. */;
  holds: boolean /** Which numbers it flies by. */;
  craft: Craft /** The afterburner is lit. */;
  burns: boolean /** How fast it slides to its left, in m/s: a helicopter does, and the fighter in a roll. */;
  slip: number /** What the fighter does besides flying, see stunts.ts. */;
  aero?: Aero;
}
/** `ahead` and `side` from the stick, `up` from the keys for up and down, all from -1 to 1. */
export interface Helm {
  ahead: number;
  side: number;
  hurry: boolean;
  up: number;
  tilt: number;
  look: number;
}
export const parked = (face: number, craft: Craft = "heavy"): Run => ({
  craft,
  slip: 0,
  burns: false,
  v: 0,
  face,
  pitch: 0,
  bank: 0,
  lift: 0,
  up: 0,
  down: true,
  fresh: false,
  holds: false,
});
/** Already up there. */
export const aloft = (face: number, lift: number, craft: Craft = "heavy"): Run => ({
  craft,
  slip: 0,
  burns: false,
  v: craft === "rotor" ? 0 : crafts[craft].air.cruise,
  face,
  pitch: 0,
  bank: 0,
  lift,
  up: 0,
  down: false,
  fresh: false,
  holds: false,
});
const G = 9.81,
  /** How much of a climb is left for each metre under the ceiling, and how steeply it comes back from over it. */ LEVELS = 0.0015,
  SETTLES = 0.12,
  LEVEL = 0.12,
  PULLS = 0.26,
  clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v)),
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const toward = (v: number, to: number, step: number): number =>
  v < to ? Math.min(to, v + step) : Math.max(to, v - step);
/** How far the nose shall go up: along his look, but a little looking about is level; the keys add to it. */
const wanted = (h: Helm, { steep }: { steep: number }): number =>
  Math.sign(h.tilt) * Math.max(0, Math.abs(h.tilt) - LEVEL) * 0.9 + (h.up * PULLS * steep) / air.steep;
/** The hardest turn at this speed, in rad/s. */
export const bends = ({ craft, v }: Pick<Run, "craft" | "v">): number =>
  craft === "rotor"
    ? Math.max(0.05, turning(v))
    : Math.min(crafts[craft].air.turn, (crafts[craft].air.pulls * G) / Math.max(1, v));
/** Along the ground: the stick gives speed and turns the front wheel, and it is slow to turn once it is fast. */
const rolls = (r: Run, h: Helm, dt: number): Run => {
  const { ground, air } = winged(r.craft);
  const holds = h.ahead < 0 && (r.holds || r.v > 0),
    to = h.ahead > 0 ? Infinity : h.ahead < 0 && !holds ? -ground.back : 0,
    rate =
      h.ahead > 0
        ? r.v < 0
          ? ground.brake
          : ground.gain * h.ahead * (h.hurry ? 1.2 : 1)
        : h.ahead < 0
          ? r.v > 0
            ? ground.brake * -h.ahead
            : 1
          : ground.rolls;
  const v = Math.min(air.most, toward(r.v, to, rate * dt)),
    fast = Math.abs(v),
    turn = Math.min(ground.turn, fast * ground.slow, ground.grip / Math.max(1, fast)),
    leaves = (h.ahead > 0 && v >= ground.leaves) || (h.ahead >= 0 && v >= ground.lifts && wanted(h, air) > 0);
  return {
    craft: r.craft,
    slip: 0,
    burns: h.hurry && h.ahead > 0,
    v,
    face: wrap(r.face - h.side * turn * Math.sign(v) * dt),
    pitch: toward(r.pitch, 0, 0.12 * dt),
    bank: toward(r.bank, 0, 0.5 * dt),
    lift: 0,
    up: 0,
    down: !leaves,
    fresh: leaves,
    holds,
  };
};
/** The speed that he gives it in the air. High up, where nothing is near, it is faster. */
export const paced = (r: Run, h: Helm, dt: number): number => {
  const { air } = winged(r.craft),
    quick = 1 + (air.thin.faster - 1) * clamp((r.lift - air.thin.from) / (air.thin.to - air.thin.from), 0, 1),
    to =
      h.ahead < 0
        ? air.least
        : quick * (h.ahead === 0 ? air.cruise : h.hurry ? air.most : air.cruise + (air.fast - air.cruise) * h.ahead);
  return toward(r.v, to, (to > r.v ? air.gain : air.ease) * dt);
};
const flies = (r: Run, h: Helm, dt: number): Run => {
  const { air, landing } = winged(r.craft),
    most = bends(r);
  const share = (rate: number): number => 1 - Math.exp(-rate * dt),
    v = paced(r, h, dt);
  const turn = clamp(-h.side * most + wrap(h.look - r.face) * air.chases, -most, most),
    want = wanted(h, air),
    fresh = r.fresh && r.lift < air.climbs && want > -LEVEL;
  const pitch =
      r.pitch +
      (Math.min(
        clamp(fresh ? Math.max(want, 0.14) : want, -air.steep, air.steep),
        Math.max(-SETTLES, (air.ceiling - r.lift) * LEVELS),
      ) -
        r.pitch) *
        share(air.noses),
    sinks = v * Math.sin(pitch),
    catches = pitch > -landing.dives && r.lift < landing.flare;
  const up = catches ? Math.max(sinks, -(landing.soft + r.lift * landing.each)) : sinks;
  return {
    craft: r.craft,
    slip: 0,
    burns: h.hurry && h.ahead > 0,
    v,
    face: wrap(r.face + turn * dt),
    pitch,
    bank: r.bank + (clamp(Math.atan((-turn * v) / G), -air.bank, air.bank) - r.bank) * share(air.banks),
    lift: Math.max(0, r.lift + up * dt),
    up,
    down: false,
    fresh,
    holds: false,
  };
};
/** The next moment, how far his look turned with it, and in the moment it touches the ground how fast it came down. */
export const next = (r: Run, h: Helm, dt: number): { run: Run; turned: number; touched: number | null } => {
  const spins = r.craft === "rotor",
    run = spins ? hovers(r, h, dt) : r.down ? rolls(r, h, dt) : flies(r, h, dt),
    lands = !run.down && !r.down && run.lift <= 0 && (!spins || run.up <= 0);
  if (spins)
    return {
      run: lands ? { ...run, down: true, up: 0 } : run,
      turned: run.down ? 0 : -h.side * turning(r.v) * dt,
      touched: lands ? drops(run) : null,
    };
  return {
    run: lands ? { ...run, down: true, fresh: false } : run,
    turned: r.down ? wrap(run.face - r.face) : -h.side * bends(r) * dt,
    touched: lands ? -run.up : null,
  };
};
export const breaks = (touched: number, craft: Craft = "heavy"): boolean =>
  touched > (craft === "rotor" ? rotor.hard : crafts[craft].landing.hard);
/** He gets on or off only while it stands. */
export const stands = ({ down, v }: Run): boolean => down && Math.abs(v) < ground.steps;
