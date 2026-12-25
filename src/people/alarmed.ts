import type { Body, Pose } from "./pose.ts";
import { type Arm, ease, facing, flat, type Foot, mix, type Solved, type Stance, stances, STILL, wrap } from "./stance.ts";

/** What people do who see somebody hold a weapon: hands up, slowly away from him, or the phone out. */
export const ACTS = {
  yields: { frames: 30, fps: 10, speed: 0 },
  "yields-back": { frames: 26, fps: 18, speed: 0.75 },
  films: { frames: 36, fps: 8, speed: 0 },
} as const;
export type Act = keyof typeof ACTS;
export const STANCE = 0.6;
const up = (s: number): Arm => ({ way: [s * 0.2, 0.2, 0.17], fingers: [s * 0.08, 0.98, -0.02], palm: [s * -0.1, 0.02, 1], pole: [s * 0.9, -0.7, -0.1] });
const UP: Stance = { hips: [0, -0.03, -0.03], low: [0, 0, 0], chest: [0, -2, 0], head: [0, 6, 0], l: up(1), r: up(-1), feet: { l: flat(0.11, 0.05, 0, 10), r: flat(-0.11, -0.09, 0, 10) } };
const FILM: Stance = { ...STILL, hips: [0, -0.02, 0.01], chest: [4, 4, 0], head: [2, 2, 0], l: { way: [-0.1, 0.13, 0.33], fingers: [-0.25, 0.8, 0.3], palm: [-0.8, -0.1, -0.5], pole: [0.8, -0.8, 0] }, r: { way: [0.1, 0.13, 0.33], fingers: [0.25, 0.8, 0.3], palm: [0.8, -0.1, -0.5], pole: [-0.8, -0.8, 0] }, feet: { l: flat(0.1, 0.08, 0, 8), r: flat(-0.11, -0.08, 0, 10) } };

export const alarmed = (body: Body) => {
  const { of, size, solve, show } = stances(body);
  const stepping = (u: number): Stance => {
    const { frames, fps, speed } = ACTS["yields-back"], along = (speed * (frames / fps) * STANCE) / size, sway = Math.sin((u + 0.06) * Math.PI * 2);
    const tread = (own: number, x: number): Foot => {
      const from = -along * 0.55;
      if (own < STANCE) return flat(x, from + (along * own) / STANCE, 10 * ease(0.42, STANCE, own), 6);
      const w = (own - STANCE) / (1 - STANCE);
      return { at: [x, 0.05 * Math.sin(Math.PI * w), mix(from + along, from, ease(0, 0.95, w))], tip: mix(10, 0, w) + 10 * Math.sin(Math.PI * w), out: 6, pole: [x * 1.2, 0.25, 1] };
    };
    return { ...UP, hips: [0.03 * sway, -0.085 - 0.012 * Math.cos(u * Math.PI * 4), -0.045], low: [3 * sway, 0, 2 * sway], feet: { l: tread(wrap(u), 0.1), r: tread(wrap(u + 0.5), -0.1) } };
  };
  const still = solve(UP), film = solve(FILM);
  const copy = (s: Solved): Solved => ({ ...s, head: s.head.clone(), chest: s.chest.clone(), arms: s.arms.map((a) => ({ ...a, way: a.way.clone() })) });
  const pose = (name: Act, k: number): Pose => {
    const u = k / ACTS[name].frames, slow = Math.sin(u * Math.PI * 2);
    if (name === "yields-back") return show(solve(stepping(u)));
    const s = copy(name === "yields" ? still : film);
    if (name === "yields") { s.chest.multiply(facing([0, 1.5 * slow, 0])); s.head.multiply(facing([3 * slow, 0, 0])); s.arms.forEach(({ way }, n) => { way.y += 0.012 * size * Math.sin(u * Math.PI * 6 + n); }); }
    else { const pans = 4 * slow; s.chest.multiply(facing([pans, 0, 0])); s.head.multiply(facing([pans, 0, 0])); s.arms.forEach(({ way }) => { way.applyQuaternion(facing([pans, 0, 0])); }); }
    return show(s);
  };
  return { pose, of };
};
