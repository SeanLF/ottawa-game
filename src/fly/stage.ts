import { MathUtils } from "three";
import type { Drop } from "./chute.ts";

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
export const lands = (sink: number): Stage => ({ act: "lands", t: 0, hard: Math.min(1, Math.max(0.35, sink / 12)) });
export const later = (s: Stage | null, walks: boolean, dt: number): Stage | null => {
  if (!s) return null;
  const t = s.t + dt * (s.act === "lands" && walks && s.t > HOLDS * s.hard ? HURRIES : 1);
  return s.act !== "crouch" && t >= (s.act === "off" ? OFF : LANDS) ? null : { ...s, t };
};
export const dips = (s: Stage | null): number =>
  s?.act === "crouch"
    ? 0.42 * MathUtils.smoothstep(s.t, 0, CROUCH)
    : s?.act === "lands"
      ? 0.75 * s.hard * MathUtils.smoothstep(s.t, 0, 0.1) * (1 - MathUtils.smoothstep(s.t, HOLDS * s.hard, LANDS))
      : 0;
export const kneels = (s: Stage | null): boolean => s?.act === "lands" && s.t < HOLDS * s.hard;
export interface Going {
  ahead: number;
  rise: number;
  slows: number;
  over: number;
  falls: boolean;
  stage: Stage | null;
  clock: number;
  drop?: Pick<Drop, "act" | "pitch"> | null;
}
export const begins = (lift: number): number => Math.min(2.5, 0.12 + lift * 0.012);
export const nearer = (lift: number): number => Math.max(1, begins(lift) / 0.06);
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
    left = part(left, "stands", MathUtils.smoothstep(t, HOLDS * hard, LANDS));
    left = part(left, "kneels", 0.45 + 0.55 * hard);
  }
  if (act === "crouch") left = part(left, "crouches", MathUtils.smoothstep(t, 0, CROUCH * 0.8));
  if (act === "crouch" || act === "lands") {
    part(left, "stands", 1);
    return all;
  }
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
  if (act === "off") left = part(left, ahead1, 1 - MathUtils.smoothstep(t, OFF * 0.45, OFF));
  const fast = Math.hypot(ahead, Math.max(0, rise)),
    flare =
      MathUtils.smoothstep(-rise, 2, 7) *
      (1 - MathUtils.smoothstep(over, 2.5, 7)) *
      (1 - MathUtils.smoothstep(ahead, 12, 24));
  left = part(
    left,
    "brakes",
    Math.max(MathUtils.smoothstep(slows, 9, 34) * MathUtils.smoothstep(ahead, SOFT, 14), flare * 0.8),
  );
  left = part(left, own ? "pierces" : "spears", MathUtils.smoothstep(fast, 66, FULL));
  left = part(left, ahead1, MathUtils.smoothstep(fast, 13, 24));
  left = part(left, "drifts", MathUtils.smoothstep(fast, 1.5, 9));
  part(left, "hovers", 1);
  return all;
};
export const leans = ({ ahead, rise, slows, stage, falls, drop }: Going): number => {
  if (stage?.act === "crouch" || stage?.act === "lands") return 0;
  if (drop)
    return drop.act === "falls" ? Math.PI / 2 + (drop.pitch > 0 ? 0.65 : 0.4) * drop.pitch : 0.05 - 0.1 * drop.pitch;
  if (falls) return 0.35;
  const fast = Math.hypot(ahead, Math.max(0, rise)),
    way = Math.atan2(rise, Math.max(rise < 0 ? 6 : 0.5, ahead)),
    slow = MathUtils.smoothstep(slows, 9, 34) * MathUtils.smoothstep(ahead, SOFT, 14);
  return (
    (Math.PI / 2 - way) * MathUtils.smoothstep(fast, 0, 21) * (1 - slow) -
    0.2 * slow -
    (ahead < 0 ? Math.max(-0.35, ahead * 0.03) * -1 : 0)
  );
};
