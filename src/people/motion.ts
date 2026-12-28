import { MathUtils } from "three";
export interface Motion {
  roll: number;
  face: number;
  bend: number;
  dip: number;
  crank: number;
  down: number;
}
const G = 9.81,
  QUICK = 6,
  TIGHT = 0.45,
  FULL = Math.PI * 2,
  IDLE = 5,
  STEP = 2.4,
  COAST = -0.35,
  MOVING = 0.45;
const swing = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const start = (face: number, toss: number): Motion => ({
  roll: toss * 2,
  face,
  bend: 0,
  dip: 0,
  crank: toss * FULL,
  down: 0,
});
export const travel = (m: Motion, face: number, v: number, pull: number, dt: number): Motion => {
  const way = v * dt,
    soft = Math.min(1, dt * QUICK),
    bend = way > 1e-3 ? m.bend + (MathUtils.clamp(swing(face - m.face) / way, -TIGHT, TIGHT) - m.bend) * soft : m.bend;
  return { ...m, roll: m.roll + way, face, bend, dip: m.dip + (MathUtils.clamp(pull, -4, 4) - m.dip) * soft };
};
export const steer = (m: Motion, base: number): number => Math.atan(base * m.bend);
export const lean = (m: Motion, v: number): number => MathUtils.clamp(Math.atan((v * v * m.bend) / G), -0.42, 0.42);
export const sway = (m: Motion, v: number): number => -MathUtils.clamp(v * v * m.bend * 0.01, -0.045, 0.045);
export const pitch = (m: Motion): number => MathUtils.clamp(m.dip * 0.006, -0.022, 0.022);
export const pedal = (m: Motion, v: number, pull: number, gear: number, stop: number, dt: number): Motion => {
  if (v > MOVING && pull > COAST)
    return m.down > 0
      ? { ...m, down: Math.max(0, m.down - dt * STEP * 1.6) }
      : { ...m, crank: (m.crank + ((v * dt) / gear) * FULL) % FULL };
  if (v > 1.6) return m;
  const left = (((stop - m.crank) % FULL) + FULL) % FULL;
  if (left > 1e-6) return { ...m, crank: left <= IDLE * dt ? stop : m.crank + IDLE * dt };
  return { ...m, down: v < MOVING ? Math.min(1, m.down + dt * STEP) : Math.max(0, m.down - dt * STEP) };
};
export interface Rows {
  ride: [first: number, count: number];
  stop: [first: number, count: number];
}
export const actOf = (m: Motion, { ride, stop }: Rows): [first: number, count: number, rate: number, phase: number] =>
  m.down > 0 ? [stop[0], stop[1], 0, m.down * (stop[1] - 1)] : [ride[0], ride[1], 0, (m.crank / FULL) * ride[1]];
export const pickOther = (count: number, taken: ReadonlySet<number>, toss: number): number => {
  const open = Array.from({ length: count }, (_, k) => k).filter((k) => !taken.has(k));
  return open.length ? open[Math.floor(toss * open.length)] : Math.floor(toss * count);
};
