import type { Triple } from "../zombies/gun.ts";

export type Team = 0 | 1;
export interface Shot {
  at: Triple;
  go: Triple;
  team: Team;
  who: number;
  age: number;
}
const G = 9.81;
export const thrown = (at: Triple, way: Triple, speed: number, team: Team, who: number): Shot => ({
  at,
  go: [way[0] * speed, way[1] * speed, way[2] * speed],
  team,
  who,
  age: 0,
});
export const flies = (s: Shot, dt: number): Shot => ({
  ...s,
  at: [s.at[0] + s.go[0] * dt, s.at[1] + s.go[1] * dt, s.at[2] + s.go[2] * dt - (G * dt * dt) / 2],
  go: [s.go[0], s.go[1], s.go[2] - G * dt],
  age: s.age + dt,
});
/** The way to hold the marker so that a ball of this speed comes down on a spot: a little above it. Null when it is too far. */
export const aimed = (from: Triple, to: Triple, speed: number): Triple | null => {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    h = to[2] - from[2],
    d = Math.hypot(dx, dy) || 1e-6,
    v2 = speed * speed,
    root = v2 * v2 - G * (G * d * d + 2 * h * v2);
  if (root < 0) return null;
  const up = Math.atan2(v2 - Math.sqrt(root), G * d),
    flat = Math.cos(up);
  return [(dx / d) * flat, (dy / d) * flat, Math.sin(up)];
};
/** Turns a way a little aside and up or down, by angles. */
export const spread = ([x, y, z]: Triple, aside: number, up: number): Triple => {
  const a = Math.atan2(y, x) + aside,
    e = Math.asin(Math.max(-1, Math.min(1, z))) + up;
  return [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)];
};
