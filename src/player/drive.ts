import type { Lie, Motion, Wish } from "./move.ts";

/** What makes a car a car. `launch`: the most its tyres push, m/s². `power`: watts for each kilogram. `grip`: the most a tyre holds sideways, m/s². `base`: metres from axle to axle. `lock`: how far the front wheels turn, in radians. */
export interface Engine { launch: number; power: number; top: number; brake: number; back: number; grip: number; base: number; lock: number; quick: number; loose: number }
const G = 9.81, ROLLS = 0.35, OVER = 1.06, HOLDS = 2.2, SCRUB = 0.35, SETTLES = 9, CRAWL = 0.4, STUNNED = 0.55;
const share = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt), within = (v: number, most: number): number => Math.max(-most, Math.min(most, v));
/** How far the wheels turn with the stick fully over: all the way at a walk, and at speed as far as the tyres can hold. */
export const locked = ({ lock, base, grip }: Engine, v: number): number => Math.min(lock, Math.atan(base * grip * OVER / Math.max(v * v, 0.01)));
/** The single-track model of racing games: two axles, front wheels that steer, and tyres that hold only so much. What they cannot hold slides. */
export const drive = (e: Engine, m: Motion, w: Wish, { slope }: Lie, dt: number): void => {
  m.jolt = Math.max(0, m.jolt - dt / STUNNED);
  const c = Math.cos(m.face), s = Math.sin(m.face), hand = w.hand === true, was = m.vx * c + m.vy * s, side = -m.vx * s + m.vy * c, fast = Math.abs(was), dead = m.jolt > 0.5, gas = dead ? 0 : w.go, stop = w.brake, air = e.power / e.top ** 3;
  let v = was;
  if (gas > 0 && v > -0.2) v += gas * Math.min(e.launch, e.power / Math.max(fast, 1)) * dt;
  else if (gas > 0) v = Math.min(0, v + e.brake * gas * dt);
  if (stop > 0 && v > 0.1) v = Math.max(0, v - stop * e.brake * dt);
  else if (stop > 0 && gas <= 0) v = Math.max(-e.back * stop, v - stop * e.launch * 0.6 * dt);
  if (hand) v -= Math.sign(v) * Math.min(Math.abs(v), e.grip * 0.4 * dt);
  const drag = (air * v * v + (gas > 0 ? 0.05 : ROLLS + fast * 0.04)) * dt;
  v = Math.abs(v) <= drag && gas <= 0 ? 0 : v - Math.sign(v) * drag;
  if (v !== 0 || Math.abs(slope) > 0.08) v -= slope * G * dt;
  m.wheel += (w.side * locked(e, was) - m.wheel) * share(e.quick, dt);
  const turn = within(v * Math.tan(m.wheel) / e.base * (hand ? 1.55 : 1), (hand ? 1.5 : OVER) * e.grip / Math.max(fast, 1.5)), turned = -turn * dt;
  m.sway += (turn - m.sway) * share(SETTLES, dt);
  const nc = Math.cos(turned), ns = Math.sin(turned), on = v * nc + side * ns, slip = side * nc - v * ns, rear = -turn * e.base / 2, hold = (hand ? e.loose : 1) * e.grip * HOLDS / 2 * dt, held = slip + within(rear - slip, hold);
  m.face = Math.atan2(Math.sin(m.face + turned), Math.cos(m.face + turned));
  m.drift = Math.min(1, Math.abs(held - rear) / 5);
  const ahead = Math.abs(on) < CRAWL * dt && gas <= 0 && stop <= 0 ? 0 : on - Math.sign(on) * Math.min(Math.abs(on), Math.abs(held - rear) * SCRUB * dt), a = Math.cos(m.face), b = Math.sin(m.face);
  m.vx = a * ahead - b * held;
  m.vy = b * ahead + a * held;
  m.lean = within(turn * v / G * 0.05, 0.05);
};
