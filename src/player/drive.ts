import type { Lie, Motion, Wish } from "./move.ts";

/** What makes a car a car. `launch`: the most its tyres push, m/s². `power`: watts for each kilogram. `grip`: the most a tyre holds sideways, m/s². `base`: metres from axle to axle. `lock`: how far the front wheels turn, in radians. */
export interface Engine {
  launch: number;
  power: number;
  top: number;
  brake: number;
  back: number;
  grip: number;
  base: number;
  lock: number;
  quick: number;
  loose: number;
}
const G = 9.81,
  ROLLS = 1.1,
  COASTS = 0.07,
  OVER = 1.06,
  HOLDS = 2.2,
  SCRUB = 0.3,
  SETTLES = 16,
  STEADY = 0.35,
  BENT = 0.65,
  WASH = 0.1,
  CRAWL = 0.4,
  STUNNED = 0.55;
/** A slide that the hand brake began goes on while he keeps his foot down and steers: from this much slide, at this gas and this speed. `ANGLE`: how far the nose may point into the bend, in radians; there it stops turning in, so he drifts and does not spin. */
const SLIDE = { from: 0.16, gas: 0.4, speed: 6, side: 0.12, hold: 2.7, turns: 2.3 },
  ANGLE = 0.85;
const share = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt),
  within = (v: number, most: number): number => Math.max(-most, Math.min(most, v));
/** Near its top speed the same stick bends less, or a highway would feel like ice skates. */
const calm = (top: number, v: number): number => 1 - STEADY * Math.min(1, Math.abs(v) / top) ** 2;
/** How far the wheels turn with the stick fully over: all the way at a walk, and at speed as far as the tyres can hold. */
export const locked = ({ lock, base, grip, top }: Engine, v: number): number =>
  Math.min(lock, Math.atan((base * grip * OVER * calm(top, v)) / Math.max(v * v, 0.01)));
/** The single-track model of racing games: two axles, front wheels that steer, and tyres that hold only so much. What they cannot hold slides. */
export const drive = (e: Engine, m: Motion, w: Wish, { slope }: Lie, dt: number): void => {
  m.jolt = Math.max(0, m.jolt - dt / STUNNED);
  const c = Math.cos(m.face),
    s = Math.sin(m.face),
    hand = w.hand === true,
    was = m.vx * c + m.vy * s,
    side = -m.vx * s + m.vy * c,
    fast = Math.abs(was),
    dead = m.jolt > 0.5,
    gas = dead ? 0 : w.go,
    stop = w.brake,
    air = e.power / e.top ** 3;
  /** How much of the tyres the bend uses: what it takes, the engine does not get. */
  const bend = m.drift > SLIDE.from ? 0 : Math.min(1, Math.abs(m.sway * was) / e.grip);
  let v = was;
  if (gas > 0 && v > -0.2) v += gas * (1 - BENT * bend) * Math.min(e.launch, e.power / Math.max(fast, 1)) * dt;
  else if (gas > 0) v = Math.min(0, v + e.brake * gas * dt);
  if (stop > 0 && v > 0.1) v = Math.max(0, v - stop * e.brake * dt);
  else if (stop > 0 && gas <= 0) v = Math.max(-e.back * stop, v - stop * e.launch * 0.6 * dt);
  const slides =
      (hand && fast > 3) ||
      (m.drift > SLIDE.from && gas > SLIDE.gas && fast > SLIDE.speed && Math.abs(w.side) > SLIDE.side),
    held0 = hand ? e.loose : slides ? e.loose * SLIDE.hold : 1;
  if (hand) v -= Math.sign(v) * Math.min(Math.abs(v), e.grip * (gas > SLIDE.gas ? 0.22 : 0.45) * dt);
  const drag = (air * v * v + (gas > 0 ? 0.05 : ROLLS + fast * COASTS) + bend * e.grip * WASH) * dt;
  v = Math.abs(v) <= drag && gas <= 0 ? 0 : v - Math.sign(v) * drag;
  if (v !== 0 || Math.abs(slope) > 0.08) v -= slope * G * dt;
  m.wheel += (w.side * locked(e, was) - m.wheel) * share(e.quick, dt);
  const asked = within(
      (v * (slides ? Math.tan(within(w.side * e.lock, e.lock)) : Math.tan(m.wheel))) / e.base,
      ((slides ? SLIDE.turns : OVER) * e.grip) / Math.max(fast, 1.5),
    ),
    nose = Math.atan2(side, Math.max(fast, 1)) * Math.sign(v || 1),
    deeper = asked * nose > 0,
    turn = slides && deeper ? asked * Math.max(0, 1 - (nose / ANGLE) ** 2) : asked,
    turned = -turn * dt;
  m.sway += (turn - m.sway) * share(SETTLES, dt);
  const nc = Math.cos(turned),
    ns = Math.sin(turned),
    on = v * nc + side * ns,
    slip = side * nc - v * ns,
    rear = (-turn * e.base) / 2,
    hold = ((held0 * e.grip * HOLDS) / 2) * dt,
    held = slip + within(rear - slip, hold);
  m.face = Math.atan2(Math.sin(m.face + turned), Math.cos(m.face + turned));
  m.drift = Math.min(1, Math.abs(held - rear) / 5);
  const ahead =
      Math.abs(on) < CRAWL * dt && gas <= 0 && stop <= 0
        ? 0
        : on - Math.sign(on) * Math.min(Math.abs(on), Math.abs(held - rear) * SCRUB * dt),
    a = Math.cos(m.face),
    b = Math.sin(m.face);
  m.vx = a * ahead - b * held;
  m.vy = b * ahead + a * held;
  m.lean = within(((turn * v) / G) * 0.05, 0.05);
};
