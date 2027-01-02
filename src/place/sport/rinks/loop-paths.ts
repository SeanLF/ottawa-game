import { MathUtils } from "three";
import rules from "./rinks.json" with { type: "json" };

export type Point = [x: number, y: number];
export interface Loop {
  at: Point[];
  long: number;
  mid: Point;
  near: number;
  area: number;
}
export interface Turner {
  s: number;
  out: number;
  pace: number;
}
export interface Frame {
  mid: Point;
  turn: number;
  long: number;
  wide: number;
}
export const loopOf = (ring: Point[], step = 1): Loop => {
  const n = ring.length,
    at: Point[] = [];
  let area = 0,
    mx = 0,
    my = 0,
    long = 0,
    near = Infinity;
  ring.forEach(([ax, ay], k) => {
    const [bx, by] = ring[(k + 1) % n],
      cross = ax * by - bx * ay;
    area += cross / 2;
    mx += (ax + bx) * cross;
    my += (ay + by) * cross;
    long += Math.hypot(bx - ax, by - ay);
  });
  const mid: Point = [mx / (6 * area), my / (6 * area)],
    many = Math.max(8, Math.round(long / step)),
    every = long / many;
  let k = 0,
    done = 0;
  for (let q = 0; q < many; q += 1) {
    let [a, b] = [ring[k], ring[(k + 1) % n]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (q * every > done + l && k < n - 1) {
      done += l;
      k += 1;
      [a, b] = [ring[k], ring[(k + 1) % n]];
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    const t = l ? Math.min(1, (q * every - done) / l) : 0;
    at.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  for (const [x, y] of at) near = Math.min(near, Math.hypot(x - mid[0], y - mid[1]));
  return { at, long, mid, near, area: Math.abs(area) };
};
export const pointOn = ({ at, long }: Loop, s: number): Point => {
  const p = (MathUtils.euclideanModulo(s, long) / long) * at.length,
    k = Math.floor(p) % at.length,
    t = p - Math.floor(p),
    a = at[k],
    b = at[(k + 1) % at.length];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
};
export const outward = (loop: Loop, s: number): Point => {
  const [ax, ay] = pointOn(loop, s - 0.8),
    [bx, by] = pointOn(loop, s + 0.8),
    l = Math.hypot(bx - ax, by - ay) || 1;
  return [(by - ay) / l, -(bx - ax) / l];
};
export const widest = (loop: Loop): number => Math.max(rules.skate.inner, 1 - rules.skate.room / loop.near);
export const spotOf = (loop: Loop, { s, out }: Turner): { x: number; y: number; face: number } => {
  const [x, y] = pointOn(loop, s),
    [ax, ay] = pointOn(loop, s - 1.2),
    [bx, by] = pointOn(loop, s + 1.2),
    [mx, my] = loop.mid;
  return { x: mx + (x - mx) * out, y: my + (y - my) * out, face: Math.atan2(by - ay, bx - ax) };
};
export const circle = (loop: Loop, all: Turner[], dt: number): void => {
  const most = widest(loop);
  for (const one of all) {
    let pace = one.pace,
      aside = 0;
    for (const other of all) {
      const ahead = MathUtils.euclideanModulo(other.s - one.s, loop.long) * one.out,
        beside = one.out - other.out;
      if (other === one || ahead > 4 || Math.abs(beside) * loop.near > 0.95) continue;
      const limit = Math.max(0, other.pace * 0.9 + (ahead - 1.6) * 1.5);
      if (limit < pace) {
        pace = limit;
        aside = (beside > 0 && one.out < most - 0.02) || other.out < rules.skate.inner + 0.15 ? 1 : -1;
      }
    }
    one.out = Math.max(rules.skate.inner, Math.min(most, one.out + ((aside * 0.7) / loop.near) * dt));
    one.s = MathUtils.euclideanModulo(one.s + (pace * dt) / one.out, loop.long);
  }
};
export const frameOf = (loop: Loop): Frame => {
  let xx = 0,
    xy = 0,
    yy = 0,
    u0 = 0,
    u1 = 0,
    v0 = 0,
    v1 = 0;
  for (const [x, y] of loop.at) {
    const dx = x - loop.mid[0],
      dy = y - loop.mid[1];
    xx += dx * dx;
    xy += dx * dy;
    yy += dy * dy;
  }
  const turn = Math.atan2(2 * xy, xx - yy) / 2,
    c = Math.cos(turn),
    s = Math.sin(turn);
  for (const [x, y] of loop.at) {
    const dx = x - loop.mid[0],
      dy = y - loop.mid[1],
      u = dx * c + dy * s,
      v = dy * c - dx * s;
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  return { mid: loop.mid, turn, long: u1 - u0, wide: v1 - v0 };
};
export const world = ({ mid, turn }: Frame, u: number, v: number): Point => {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  return [mid[0] + u * c - v * s, mid[1] + u * s + v * c];
};
export const gateOf = (
  loop: Loop,
  frame: Frame,
  level: number,
  height: (x: number, y: number) => number | null,
  fixed?: Point,
): number => {
  let best = -Infinity,
    gate = 0;
  for (let s = 0; s < loop.long; s += fixed ? 0.25 : 2) {
    const [x, y] = pointOn(loop, s),
      [nx, ny] = outward(loop, s),
      dx = x - loop.mid[0],
      dy = y - loop.mid[1],
      far = height(x + nx * 5, y + ny * 5),
      side = Math.abs(dy * Math.cos(frame.turn) - dx * Math.sin(frame.turn)) / frame.wide;
    const score = fixed
      ? -Math.hypot(x - fixed[0], y - fixed[1])
      : side - (far === null ? 9 : Math.abs(far - level) * 0.8) + (ny < 0 ? 0.05 : 0);
    if (score > best) {
      best = score;
      gate = s;
    }
  }
  return gate;
};
export const topOf = (loop: Loop, height: (x: number, y: number) => number | null): number | null => {
  let top = -Infinity;
  for (const out of [0.15, 0.5, 0.8, 1, 1.04])
    for (let s = 0; s < loop.long; s += 3) {
      const [x, y] = pointOn(loop, s),
        z = height(loop.mid[0] + (x - loop.mid[0]) * out, loop.mid[1] + (y - loop.mid[1]) * out);
      if (z === null) return null;
      top = Math.max(top, z);
    }
  return top;
};
