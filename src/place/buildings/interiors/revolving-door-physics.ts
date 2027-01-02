import type { Point } from "./plan.ts";
import rules from "./revolving-door-physics.json" with { type: "json" };

export interface Turning {
  angle: number;
  pace: number;
}
const QUARTER = Math.PI / 2,
  { body, shoulder, post, open, most, slows, rests, lean } = rules;
const held = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v)),
  off = (a: number): number => a - QUARTER * Math.round(a / QUARTER);
export const neckOf = (r: number): number => r * Math.sin(open) - body;
export const slackOf = (far: number): number => Math.max(0, QUARTER / 2 - Math.asin(Math.min(1, shoulder / far)));
export const coasts = ({ angle, pace }: Turning, dt: number): Turning => {
  const now = off(angle),
    way = Math.sign(pace) || -Math.sign(now),
    left = way * now <= 0 ? Math.abs(now) : QUARTER - Math.abs(now),
    fast = Math.max(rests, Math.min(Math.abs(pace) * Math.exp(-slows * dt), left * 3)),
    step = Math.min(left, fast * dt);
  return left < 1e-6 && Math.abs(pace) <= rests
    ? { angle, pace: 0 }
    : { angle: angle + way * step, pace: step < left ? way * fast : 0 };
};
export const pushed = (door: Turning, r: number, from: Point, to: Point, dt: number): { door: Turning; at: Point } => {
  const far = Math.hypot(...from),
    wide = neckOf(r),
    outer = r + body;
  if (far > outer + 1 && Math.hypot(...to) > outer) return { door: coasts(door, dt), at: to };
  const a0 = far < 1e-6 ? Math.PI : Math.atan2(from[1], from[0]),
    [vx, vy] = [to[0] - from[0], to[1] - from[1]],
    out = vx * Math.cos(a0) + vy * Math.sin(a0),
    along = vy * Math.cos(a0) - vx * Math.sin(a0);
  const inside = far < r,
    free = Math.abs(from[1]) <= wide + 1e-9,
    low = inside || free ? post : outer,
    high = inside && !free ? r - body : Infinity,
    wish = far + out,
    stopped = Math.max(0, low - wish);
  const aims = inside || free ? 1 : Math.abs(from[1]) < r * Math.sin(open) ? -Math.sign(from[0] * from[1]) : 0,
    side = along + aims * lean * stopped;
  let d = held(wish, low, high),
    a = a0 + (inside ? held(side / d, -most * dt, most * dt) : side / d),
    next = coasts(door, dt);
  const narrow = (): void => {
    if (d <= r - body || d >= outer) return;
    const middle = Math.cos(a) < 0 ? Math.PI : 0,
      most = Math.asin(Math.min(1, wide / d)),
      turn = a - middle - 2 * Math.PI * Math.round((a - middle) / (2 * Math.PI));
    a = middle + held(turn, -most, most);
  };
  if (inside || free) narrow();
  if (d < r + shoulder) {
    const slack = slackOf(d),
      lead = off(a - door.angle),
      wants = lead - held(lead, -slack, slack),
      step = held(wants, -most * dt, most * dt);
    if (wants) {
      next = { angle: door.angle + step, pace: step / dt };
      if (step !== wants) {
        if (inside) {
          a -= wants - step;
          narrow();
        } else [d, a] = [far, a0];
      }
    } else if (Math.abs(off(a - next.angle)) > slack) next = { angle: door.angle, pace: 0 };
  }
  return { door: next, at: [d * Math.cos(a), d * Math.sin(a)] };
};
