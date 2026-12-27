/** What falls out when something breaks: glass, or the letters of a mailbox. It starts anywhere in a field round a place (east, north, up) and falls to `floor`. `ax`, `ay`: along the field; `out`: the way it flies, east and north; `push`: how fast. */
export interface Spill {
  of: "glass" | "letters";
  x: number;
  y: number;
  z: number;
  ax: number;
  ay: number;
  wide: number;
  high: number;
  out: readonly [number, number];
  push: number;
  floor: number;
  t: number;
  many: number;
  size: number;
}
/** Where a piece is. `turn` round the upright axis, `tip` out of the flat: 0 when it lies. */
export interface Bit {
  x: number;
  y: number;
  z: number;
  turn: number;
  tip: number;
  long: number;
  broad: number;
}
const G = 9.81,
  TAU = Math.PI * 2,
  SETTLES = 0.25,
  SINKS = 1.35,
  dice = (k: number, n: number): number => {
    const s = Math.sin(k * 91.345 + n * 47.853) * 47453.5453;
    return s - Math.floor(s);
  };
/** Seconds until the last piece of it lies still. */
export const ends = ({ of, z, high, floor }: Spill): number => {
  const far = Math.max(0.1, z + high - floor);
  return of === "glass" ? 0.35 + Math.sqrt((2 * far) / G) + SETTLES : 1.2 + (far + 1.2) / SINKS;
};
/** Where piece `k` is so many seconds after it: glass falls straight and stays, a letter is thrown up and comes down slowly from side to side. */
export const bitAt = (k: number, s: Spill, since: number): Bit => {
  const u = (dice(k, 1) * 2 - 1) * s.wide,
    v = (dice(k, 2) * 2 - 1) * s.high,
    x = s.x + s.ax * u,
    y = s.y + s.ay * u,
    z = Math.max(s.floor + 0.02, s.z + v),
    [ox, oy] = s.out,
    salt = Math.floor(s.t * 10) % 97,
    own = dice(k + salt, 3),
    spin = (dice(k, 4) - 0.5) * 14,
    lies = dice(k + salt, 5) * TAU,
    size = s.size * (0.3 + 0.7 * dice(k, 6) ** 2);
  if (s.of === "glass") {
    const starts = 0.35 * dice(k, 7) * dice(k, 8),
      t = Math.max(0, since - starts),
      falls = Math.sqrt((2 * (z - s.floor)) / G),
      on = Math.min(t, falls),
      after = Math.min(SETTLES, Math.max(0, t - falls)) / SETTLES,
      fast = s.push * (0.2 + 0.8 * own),
      side = (dice(k, 9) - 0.5) * 0.9,
      slid = on + falls * 0.35 * (1 - (1 - after) ** 2);
    return {
      x: x + (ox * fast - oy * side) * slid,
      y: y + (oy * fast + ox * side) * slid,
      z: z - (G * on * on) / 2,
      turn: lies + spin * (on - falls) * 0.4,
      tip: t < falls ? 1.4 + spin * 0.3 * (on - falls) : 1.4 * (1 - after) ** 2,
      long: size,
      broad: size * (0.35 + 0.6 * dice(k, 10)),
    };
  }
  const up = 1.5 + 2.6 * dice(k, 7),
    rises = up / G,
    top = z + (up * up) / (2 * G),
    t = Math.max(0, since),
    lands = rises + (top - s.floor) / SINKS,
    on = Math.min(t, lands),
    still = t >= lands,
    way = Math.atan2(oy, ox) + (dice(k, 8) - 0.5) * 2.2,
    fast = s.push * (0.35 + 0.65 * own),
    far = (fast * (1 - Math.exp(-1.6 * on))) / 1.6,
    sway = still ? 0 : Math.sin(on * 5 + own * TAU) * 0.12;
  return {
    x: x + Math.cos(way) * far - Math.sin(way) * sway,
    y: y + Math.sin(way) * far + Math.cos(way) * sway,
    z: on < rises ? z + up * on - (G * on * on) / 2 : Math.max(s.floor, top - (on - rises) * SINKS),
    turn: lies + spin * 0.4 * (on - lands),
    tip: still ? 0 : 0.7 * Math.sin(on * 5 + own * TAU + 1),
    long: 0.24,
    broad: 0.115,
  };
};
