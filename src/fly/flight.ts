import { z } from "zod";
import { G, type Motion, type Wish, wrap } from "../player/move.ts";
import table from "./flyers.json" with { type: "json" };

export type Fly = keyof typeof table;
const much = z.number().min(0);
const row = z.strictObject({
  label: z.string().min(1),
  /** Of the speed in the air. */ pace: much,
  gain: much,
  ease: much,
  /** From the stick sideways, in rad/s; with 0 he slides sideways instead. */ turns: much,
  /** How fast the body comes round to the look. */ swing: much,
  bank: much.max(1.4),
  /** It never flies slower, in m/s. */ least: much,
  dives: z.enum(["never", "hurry", "always"]),
  hover: much,
  /** How far ahead of him a wall stops it, in metres. */ nose: much,
  back: much,
  up: much,
  /** How much the view falls back and widens with speed. */ feels: much.max(1),
  /** Only for what hangs under warm air, see buoy.ts. */ buoy: z
    .strictObject({ up: much, down: much, heats: much, wind: much })
    .optional(),
});
export type Flyer = z.infer<typeof row>;
export const flyers = z.record(z.enum(Object.keys(table) as Fly[]), row).parse(table);

const LEVEL = 0.14,
  STEEP = 1.2,
  LOWEST = 3,
  FLARE = 2,
  ROLLS = 5;
/** Slow over the street, faster higher up, in m/s. `boost` counts the seconds he has been in a hurry. */
export const paceAt = (lift: number, hurry: boolean, boost: number): number =>
  hurry ? (lift > 6 ? (boost > 2.5 ? 110 : 60) : 22) : 5 + Math.min(lift, 60) * 0.35;
/** How steep he flies, in radians: along the look, but the little tilt of looking about is level. */
export const steep = ({ dives }: Flyer, hurry: boolean, tilt: number): number =>
  dives === "always" || (dives === "hurry" && hurry)
    ? Math.sign(tilt) * Math.min(STEEP, Math.max(0, Math.abs(tilt) - LEVEL))
    : 0;
/** Skimming a roof or the street is no landing: he lands when he wants to go down, or when he is nearly still. */
export const glides = ({ least }: Flyer, speed: number, up: number): boolean => up > -0.1 && (least > 0 || speed > 4);
/** One step in the air. Says how far the look turned and how far he climbed; a dive ends a little above whatever is below. */
export const flown = (
  f: Flyer,
  m: Motion,
  w: Wish,
  {
    lift,
    tilt,
    pace,
    wind: [east, north] = [0, 0],
  }: { lift: number; tilt: number; pace: number; wind?: readonly [number, number] },
  dt: number,
): { turned: number; climbed: number } => {
  const share = (rate: number) => 1 - Math.exp(-rate * dt),
    turned = -w.side * f.turns * dt,
    look = w.look + turned,
    side = f.turns ? 0 : w.side,
    long = Math.hypot(w.ahead, side),
    top = (pace * f.pace) / Math.max(1, long),
    up = steep(f, w.hurry, tilt);
  const ahead = Math.max(f.least || -Infinity, w.ahead * top) * (w.ahead > 0 || f.least ? Math.cos(up) : 1),
    c = Math.cos(look),
    s = Math.sin(look),
    k = share(long > 0.01 || f.least ? f.gain : f.ease);
  m.vx += (c * ahead + s * side * top + east - m.vx) * k;
  m.vy += (s * ahead - c * side * top + north - m.vy) * k;
  const speed = Math.hypot(m.vx, m.vy),
    yaw = wrap(look - m.face) * share(f.swing),
    along = m.vx * c + m.vy * s;
  m.face = wrap(m.face + yaw);
  const roll = f.turns ? Math.atan(((-yaw / dt) * speed) / G) : side * Math.min(1, speed / 8) * f.bank;
  m.lean += (Math.max(-f.bank, Math.min(f.bank, roll)) - m.lean) * share(ROLLS);
  const climb = Math.max(0, along) * Math.tan(up);
  return {
    turned,
    climbed: (climb < 0 || (f.least && lift < LOWEST) ? Math.max(climb, (LOWEST - lift) * FLARE) : climb) * dt,
  };
};
/** A wall in the air hurts from this speed on, in m/s, and never kills a healthy man at once. */
export const CRASH = 20;
export const hurts = (lost: number): number => (lost < CRASH ? 0 : Math.min(26, lost));
