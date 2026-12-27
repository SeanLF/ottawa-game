import type { Body, Pose } from "./pose.ts";
import { type Arm, ease, facing, flat, type Stance, stances, STILL } from "./stance.ts";

/** Somebody who gets a load of seeds in the face sits down, brushes them out of the hair, and goes on after a while. */
export const ACTS = {
  sits: { frames: 18, fps: 16, speed: 0, once: true },
  brushes: { frames: 36, fps: 9, speed: 0, once: false },
  stands: { frames: 26, fps: 16, speed: 0, once: true },
} as const;
export type Act = keyof typeof ACTS;
const long = (act: Act): number => (ACTS[act].frames - 1) / ACTS[act].fps,
  LEAST = 9,
  MORE = 6;
/** What they do so many seconds after they were hit; `own` tells people apart, so that not everybody gets up at once. */
export const rests = (since: number, own: number, t: number): { act: Act; since: number } | null => {
  const age = t - since,
    up = LEAST + MORE * (own % 1);
  if (age < 0 || age >= up + long("stands")) return null;
  return age < long("sits")
    ? { act: "sits", since }
    : age < up
      ? { act: "brushes", since: since + long("sits") }
      : { act: "stands", since: since + up };
};
/** Hit once more: whoever sits already stays down longer and does not sit down twice. */
export const again = (since: number | undefined, own: number, t: number): number => {
  const now = since === undefined ? null : rests(since, own, t);
  return now && now.act !== "stands" ? Math.max(since!, t - long("sits") - 0.001) : t;
};

const KNEE: Arm = {
    way: [0.02, -0.3, 0.36],
    fingers: [0.15, -0.3, 0.95],
    palm: [0, -1, -0.2],
    pole: [-0.7, -0.4, 0.1],
  },
  PROP: Arm = { way: [0.14, -0.5, -0.2], fingers: [0.35, -0.15, -0.9], palm: [0, -1, 0.1], pole: [0.6, 0.1, -0.8] };
const SQUAT: Stance = {
  hips: [0, -0.42, -0.22],
  low: [0, 22, 0],
  chest: [0, 34, 0],
  head: [0, 14, 0],
  l: { way: [0.08, -0.4, 0.2], fingers: [0.1, -0.6, 0.7], palm: [-0.4, -0.8, 0], pole: [0.6, -0.2, -0.7] },
  r: { way: [-0.08, -0.4, 0.2], fingers: [-0.1, -0.6, 0.7], palm: [0.4, -0.8, 0], pole: [-0.6, -0.2, -0.7] },
  feet: { l: flat(0.12, 0.05), r: flat(-0.12, 0.02) },
};
const GROUND: Stance = {
  hips: [0, 0.13, -0.5],
  low: [0, -10, 0],
  chest: [0, 8, 0],
  head: [0, 10, 0],
  l: PROP,
  r: KNEE,
  feet: { l: { ...flat(0.12, 0.63), tip: 58 }, r: { ...flat(-0.13, 0.67), tip: 58 } },
};
const HAIR: Stance = {
  ...GROUND,
  chest: [-6, 12, 0],
  head: [-8, 24, 6],
  r: { way: [0.08, 0.16, 0.15], fingers: [0.6, 0.6, -0.3], palm: [0.1, -1, 0.1], pole: [-0.9, -0.1, 0.4] },
};
export const showered = (body: Body) => {
  const { of, solve, between, show } = stances(body),
    still = solve(STILL),
    squat = solve(SQUAT),
    ground = solve(GROUND, "back"),
    hair = solve(HAIR, "back");
  const pose = (name: Act, k: number): Pose => {
    const { frames } = ACTS[name],
      u = k / (name === "brushes" ? frames : frames - 1),
      goes = (d: number) =>
        d < 0.55 ? between(still, squat, ease(0, 0.55, d)) : between(squat, ground, ease(0.55, 1, d));
    if (name === "sits") return show(goes(u));
    if (name === "stands") return show(goes(1 - u));
    const up = ease(0.08, 0.26, u) - ease(0.62, 0.8, u),
      s = between(ground, hair, up);
    s.arms[1].way.x += 0.03 * up * Math.sin(u * Math.PI * 2 * 6);
    s.head
      .multiply(facing([4 * up * Math.sin(u * Math.PI * 2 * 6), 0, 0]))
      .multiply(facing([14 * (1 - up) * Math.sin(u * Math.PI * 2), 0, 0]));
    return show(s);
  };
  return { pose, of };
};
