import type { Does } from "./ranks.ts";

/** Where the hands of a bandsman are, and what they hold, at every part of the bar. The bake puts the arms there and the page draws sticks and mace from the same rows, so no hand can leave them. Metres before the chest of somebody of the usual size: x to the left, y up from the shoulders, z ahead. */
export type Three = readonly [number, number, number];
export interface Hand {
  spot: Three;
  fingers: Three;
  palm: Three;
  elbow: Three /** Which way the stick, the beater or the mace points from this hand. */;
  way?: Three;
}
export type Side = 1 | -1;
/** The drums: the middle of the upper head, or of the whole one when it hangs on its side. */
export const DRUMS = {
  side: { at: [0, -0.44, 0.36], round: 0.18, deep: 0.3 },
  tenor: { at: [0, -0.46, 0.38], round: 0.22, deep: 0.3 },
  bass: { at: [0, -0.3, 0.47], round: 0.33, deep: 0.34 },
} as const satisfies Partial<Record<Does, { at: Three; round: number; deep: number }>>;
/** How far each reaches from the hand to its tip, and behind the hand. */
export const STICKS = {
  side: { long: 0.27, behind: 0.08 },
  tenor: { long: 0.25, behind: 0.05 },
  bass: { long: 0.24, behind: 0.05 },
  mace: { long: 1.14, behind: 0.2 },
} as const;
const mix = (a: Three, b: Three, t: number): Three => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ],
  unit = ([x, y, z]: Three): Three => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };
const to = (a: Three, b: Three): Three => unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
  turned = (side: Side, [x, y, z]: Three): Three => [x * side, y, z];
/** 0 when a stick lies on the drum, 1 when it is highest: `every` beats, the first at `from`. */
const liftAt = (beat: number, every: number, from: number): number =>
  Math.abs(Math.sin((Math.PI * (beat - from)) / every)) ** 0.8;
/** When each hand strikes: the side drums twice a beat, the other two once in turn. */
export const STRIKES = {
  side: { every: 1, left: 0.5, right: 0 },
  tenor: { every: 2, left: 1, right: 0 },
  bass: { every: 2, left: 1, right: 0 },
} as const;
const lifts = (does: "side" | "tenor" | "bass", side: Side, beat: number): number => {
  const { every, left, right } = STRIKES[does];
  return liftAt(beat, every, side > 0 ? left : right);
};
/** `beat` runs from 0 to 4. Without a row the arm swings as in the recorded walk, as with the guard: they carry nothing. */
export const handAt = (does: Does, side: Side, beat: number): Hand | null => {
  if (does === "guard") return null;
  if (does === "mace") {
    if (side > 0) return null;
    const up = 0.5 - 0.5 * Math.cos((beat / 4) * Math.PI * 2);
    return {
      spot: mix([-0.27, -0.3, 0.28], [-0.33, 0.02, 0.36], up),
      fingers: [0.62, 0, 0.78],
      palm: [0.78, 0, -0.62],
      elbow: [-0.6, -0.8, -0.2],
      way: unit(mix([0.02, -1, 0.1], [-0.14, -0.9, 0.42], up)),
    };
  }
  if (does === "pipes")
    return side > 0
      ? { spot: [0.045, -0.3, 0.27], fingers: [-0.9, -0.12, 0.42], palm: [-0.42, 0, -0.9], elbow: [1, -0.35, 0.05] }
      : { spot: [0.012, -0.41, 0.3], fingers: [0.9, -0.12, 0.42], palm: [0.42, 0, -0.9], elbow: [-0.9, -0.5, -0.1] };
  const lift = lifts(does, side, beat);
  if (does === "bass") {
    const spot = turned(side, [0.37 + 0.17 * lift, -0.2 + 0.05 * lift, 0.4]),
      tip = turned(side, [DRUMS.bass.deep / 2 + 0.03 + 0.33 * lift, -0.32 + 0.12 * lift, 0.47]);
    return {
      spot,
      fingers: turned(side, [-0.35, -0.3, 0.88]),
      palm: turned(side, [-0.88, 0, -0.35]),
      elbow: turned(side, [1, -0.5, -0.3]),
      way: to(spot, tip),
    };
  }
  const {
    at: [, y, z],
  } = DRUMS[does];
  if (does === "side") {
    const spot = turned(side, [0.14, y + 0.12 + 0.05 * lift, z - 0.16]),
      tip = turned(side, [0.04, y + 0.015 + 0.17 * lift, z + 0.03]);
    return {
      spot,
      fingers: turned(side, [-0.4, -0.2, 0.9]),
      palm: [0, -1, -0.2],
      elbow: turned(side, [0.8, -0.6, -0.3]),
      way: to(spot, tip),
    };
  }
  const spot = mix(turned(side, [0.17, y + 0.14, z - 0.14]), turned(side, [0.36, 0.2, 0.26]), lift),
    low = to(spot, turned(side, [0.06, y + 0.04, z + 0.02])),
    way = unit(mix(low, turned(side, [-0.25, 0.95, 0.15]), Math.min(1, lift * 1.4)));
  return {
    spot,
    fingers: unit(mix(turned(side, [-0.4, -0.2, 0.9]), turned(side, [-0.5, 0.35, 0.8]), lift)),
    palm: unit(mix([0, -1, -0.2], turned(side, [-0.8, -0.3, -0.4]), lift)),
    elbow: turned(side, [0.8, -0.6, -0.2]),
    way,
  };
};
