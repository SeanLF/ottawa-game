import type { Drop } from "./chute.ts";

/** Everything he can look like in the air, baked by `stances.mjs`. */
export const STANCES = [
  "stands",
  "hovers",
  "drifts",
  "reaches",
  "leads",
  "spears",
  "pierces",
  "brakes",
  "crouches",
  "kneels",
  "tumbles",
  "flails",
] as const;
export type Stance = (typeof STANCES)[number];
/** Going up and coming down take a moment of their own: he crouches, he is off, he lands on one knee. `hard` from 0 to 1. */
export interface Stage {
  act: "crouch" | "off" | "lands";
  t: number;
  hard: number;
}
export const TAPS = 0.07,
  CROUCH = 0.2,
  OFF = 0.55,
  LANDS = 0.95,
  PUSH = 19,
  FADES = 4.2,
  FULL = 90;
const HOLDS = 0.34,
  HURRIES = 2.6,
  SOFT = 4;
const ramp = (v: number, a: number, b: number): number => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
export const lands = (sink: number): Stage => ({ act: "lands", t: 0, hard: Math.min(1, Math.max(0.35, sink / 12)) });
/** The same stage a moment later, or none. A crouch waits for the push that ends it; when he wants to walk he is up sooner. */
export const later = (s: Stage | null, walks: boolean, dt: number): Stage | null => {
  if (!s) return null;
  const t = s.t + dt * (s.act === "lands" && walks && s.t > HOLDS * s.hard ? HURRIES : 1);
  return s.act !== "crouch" && t >= (s.act === "off" ? OFF : LANDS) ? null : { ...s, t };
};
/** How much lower his eyes are then, in metres. */
export const dips = (s: Stage | null): number =>
  s?.act === "crouch"
    ? 0.42 * ramp(s.t, 0, CROUCH)
    : s?.act === "lands"
      ? 0.75 * s.hard * ramp(s.t, 0, 0.1) * (1 - ramp(s.t, HOLDS * s.hard, LANDS))
      : 0;
/** While he kneels he goes nowhere. */
export const kneels = (s: Stage | null): boolean => s?.act === "lands" && s.t < HOLDS * s.hard;
export interface Going {
  /** Forward and up, in m/s. */ ahead: number;
  rise: number /** How hard he slows down, in m/s². */;
  slows: number /** Metres to whatever is below. */;
  over: number;
  falls: boolean;
  stage: Stage | null;
  clock: number;
  drop?: Pick<Drop, "act" | "pitch"> | null;
}
/** So far from his eyes the picture begins, in metres: further when he is high up, or far roofs would flicker. */
export const begins = (lift: number): number => Math.min(2.5, 0.12 + lift * 0.012);
/** So large his own body is drawn round his eyes then: it looks the same, and nothing of his arms is cut off. */
export const nearer = (lift: number): number => Math.max(1, begins(lift) / 0.06);
/** How much of each stance there is at once. Together they are always 1, and none of them comes at a stroke. For his `own` eyes the fists are lower, so that he sees them past his sleeves: one ahead, both at full speed. */
export const shares = (
  { ahead, rise, slows, over, falls, stage, clock, drop }: Going,
  own = false,
): Record<Stance, number> => {
  const all = Object.fromEntries(STANCES.map((n) => [n, 0])) as Record<Stance, number>,
    { act, t = 0, hard = 1 } = stage ?? {},
    ahead1: Stance = own ? "leads" : "reaches";
  const part = (left: number, n: Stance, k: number): number => {
    all[n] += left * k;
    return left * (1 - k);
  };
  let left = 1;
  if (act === "lands") {
    left = part(left, "stands", ramp(t, HOLDS * hard, LANDS));
    left = part(left, "kneels", 0.45 + 0.55 * hard);
  }
  if (act === "crouch") left = part(left, "crouches", ramp(t, 0, CROUCH * 0.8));
  if (act === "crouch" || act === "lands") {
    part(left, "stands", 1);
    return all;
  }
  /** Flat with his arms out, the arms back when he goes head down. Under the canopy he holds the lines, and pulls them down to brake. */
  if (drop?.act === "falls") {
    left = part(left, "drifts", 0.75 * Math.max(0, drop.pitch));
    part(left, "brakes", 1);
    return all;
  }
  if (drop) {
    left = part(left, "spears", 0.94 - 0.6 * Math.max(0, -drop.pitch));
    part(left, "stands", 1);
    return all;
  }
  if (falls) {
    const k = 0.5 - 0.5 * Math.cos(clock * 6.6);
    left = part(left, "tumbles", k);
    part(left, "flails", 1);
    return all;
  }
  if (act === "off") left = part(left, ahead1, 1 - ramp(t, OFF * 0.45, OFF));
  const fast = Math.hypot(ahead, Math.max(0, rise)),
    flare = ramp(-rise, 2, 7) * (1 - ramp(over, 2.5, 7)) * (1 - ramp(ahead, 12, 24));
  left = part(left, "brakes", Math.max(ramp(slows, 9, 34) * ramp(ahead, SOFT, 14), flare * 0.8));
  left = part(left, own ? "pierces" : "spears", ramp(fast, 66, FULL));
  left = part(left, ahead1, ramp(fast, 13, 24));
  left = part(left, "drifts", ramp(fast, 1.5, 9));
  part(left, "hovers", 1);
  return all;
};
/** How far he lies over, in radians: 0 upright, a quarter turn flat along his way, less when he slows down. */
export const leans = ({ ahead, rise, slows, stage, falls, drop }: Going): number => {
  if (stage?.act === "crouch" || stage?.act === "lands") return 0;
  if (drop)
    return drop.act === "falls" ? Math.PI / 2 + (drop.pitch > 0 ? 0.65 : 0.4) * drop.pitch : 0.05 - 0.1 * drop.pitch;
  if (falls) return 0.35;
  const fast = Math.hypot(ahead, Math.max(0, rise)),
    way = Math.atan2(rise, Math.max(rise < 0 ? 6 : 0.5, ahead)),
    slow = ramp(slows, 9, 34) * ramp(ahead, SOFT, 14);
  return (
    (Math.PI / 2 - way) * ramp(fast, 0, 21) * (1 - slow) -
    0.2 * slow -
    (ahead < 0 ? Math.max(-0.35, ahead * 0.03) * -1 : 0)
  );
};
