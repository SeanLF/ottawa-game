import type { Hold } from "./holds.ts";
import type { Body, Pose } from "./pose.ts";
import { type Arm, ease, flat, mix, type Stance, STILL, stances, wrap } from "./stance.ts";
import type { Bow } from "./unhoused.ts";

/** Somebody who has had enough and walks by himself. */
export const WALKS: Record<string, Hold & { bow?: Bow }> = {
  sways: { base: "walk", bow: { nod: 4, roll: 0, sways: 7, head: 7 }, arms: {} },
  "sways-stand": { base: "stand", most: 24, bow: { nod: 5, roll: 2, sways: 5, head: 8 }, arms: {} },
};
/** The one at the door with the hands before him; a cigarette; a good joke. */
const STANDS = {
  guards: { frames: 40, fps: 6, speed: 0 },
  smokes: { frames: 110, fps: 10, speed: 0 },
  laughs: { frames: 60, fps: 12, speed: 0 },
} as const;
/** On the edge of the pavement with the head down, and the friend beside him with a hand on his back. */
export const KERB = { slumps: { frames: 40, fps: 5, speed: 0 }, minds: { frames: 48, fps: 6, speed: 0 } } as const;
export const MADE = { ...STANDS, ...KERB };
const CLASPED = (sign: 1 | -1): Arm => ({
  way: [-sign * 0.15, -0.46, 0.17 + (sign > 0 ? 0.03 : 0)],
  fingers: [-sign * 0.75, -0.6, 0.25],
  palm: [0, -0.2, -1],
  pole: [sign * 0.8, -0.2, -0.4],
});
const LOW_HAND: Arm = {
    way: [-0.09, -0.36, 0.25],
    fingers: [0.3, -0.35, 0.85],
    palm: [0.9, -0.2, -0.2],
    pole: [-0.5, -0.7, -0.5],
  },
  AT_MOUTH: Arm = {
    way: [0.1, 0.05, 0.2],
    fingers: [0.45, 0.85, -0.2],
    palm: [0.35, 0, -0.95],
    pole: [-0.6, -0.8, 0.1],
  };
const BELLY: Arm = { way: [-0.12, -0.36, 0.2], fingers: [-0.85, -0.1, 0.4], palm: [0, 0, -1], pole: [0.7, -0.5, -0.4] };
const HANGS = (sign: 1 | -1): Arm => ({
  way: [-sign * 0.08, -0.3, 0.3],
  fingers: [-sign * 0.45, -0.75, 0.4],
  palm: [-sign * 0.5, -0.2, -0.8],
  pole: [sign * 0.9, -0.3, 0],
});
const EDGE = { l: { ...flat(0.13, 0.52), tip: 58 }, r: { ...flat(-0.13, 0.52), tip: 58 } };
const SLUMPS: Stance = {
  hips: [0, 0.115, 0],
  low: [0, 8, 0],
  chest: [0, 40, 0],
  head: [6, 58, 0],
  l: HANGS(1),
  r: HANGS(-1),
  feet: EDGE,
};
const MINDS: Stance = {
  hips: [0, 0.115, 0],
  low: [0, 0, 0],
  chest: [0, 14, -4],
  head: [-34, 20, 0],
  l: HANGS(1),
  r: { way: [-0.27, -0.17, -0.1], fingers: [-0.9, 0.1, 0.15], palm: [0.1, -0.5, 0.85], pole: [-0.4, -0.6, -0.6] },
  feet: EDGE,
};
const between = (a: Arm, b: Arm, t: number): Arm => ({
  way: a.way.map((v, k) => mix(v, b.way[k], t)) as Arm["way"],
  fingers: a.fingers.map((v, k) => mix(v, b.fingers[k], t)) as Arm["way"],
  palm: a.palm.map((v, k) => mix(v, b.palm[k], t)) as Arm["way"],
  pole: a.pole.map((v, k) => mix(v, b.pole[k], t)) as Arm["way"],
});
/** The hand with the cigarette goes up twice in every round. */
export const drag = (u: number): number =>
  Math.max(
    ...[0.12, 0.58].map((from) => {
      const w = wrap(u - from);
      return ease(0, 0.07, w) * (1 - ease(0.16, 0.24, w));
    }),
  );
export const nightly = (body: Body) => {
  const { of, solve, show } = stances(body);
  const pose = (name: keyof typeof MADE, k: number): Pose => {
    const u = k / MADE[name].frames,
      round = u * Math.PI * 2,
      breath = Math.sin(round * 2);
    if (name === "slumps")
      return show(
        solve(
          {
            ...SLUMPS,
            chest: [2 * Math.sin(round), 40 + 1.5 * breath, 0],
            head: [6 + 4 * Math.sin(round), 58 + 3 * breath, 0],
          },
          "back",
        ),
      );
    if (name === "minds")
      return show(solve({ ...MINDS, chest: [0, 14 + breath, -4], head: [-34 + 5 * Math.sin(round), 20, 0] }, "back"));
    if (name === "guards")
      return show(
        solve({
          ...STILL,
          chest: [0, 0.8 * breath, 0],
          head: [18 * Math.sin(round), 2, 0],
          l: CLASPED(1),
          r: CLASPED(-1),
          feet: { l: flat(0.15, 0.02, 0, 12), r: flat(-0.15, 0.02, 0, 12) },
        }),
      );
    if (name === "smokes") {
      const up = drag(u);
      return show(
        solve({
          ...STILL,
          chest: [0, 3 + 0.8 * breath - 2 * up, 0],
          head: [5 * Math.sin(round) * (1 - up), 4 + 4 * up, 0],
          r: between(LOW_HAND, AT_MOUTH, up),
          feet: { l: flat(0.11, 0.05, 0, 10), r: flat(-0.11, -0.03, 0, 14) },
        }),
      );
    }
    const burst = Math.sin(Math.PI * Math.min(1, u / 0.7)) ** 2,
      shakes = burst * Math.sin(round * 9);
    return show(
      solve({
        ...STILL,
        chest: [6 * Math.sin(round), 3 + 11 * burst + 2.5 * shakes, 0],
        head: [8 * Math.sin(round), 4 - 20 * burst + 2 * shakes, 0],
        l: between(STILL.l, BELLY, burst),
        feet: { l: flat(0.12, 0.04, 0, 8), r: flat(-0.12, -0.04, 0, 12) },
      }),
    );
  };
  return { pose, of };
};
