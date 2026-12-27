import type { Company } from "../people/bodies";
import { lots, me } from "../core/core";
import { aside } from "../water/stride";
import { near, type Piste } from "./lines.ts";
import { longOf, onward, placeOn, type Run } from "./ride.ts";

export type Clip = [first: number, count: number, fps: number, phase: number];
export interface Goer {
  run: Run;
  pace: number;
  kind: number;
  size: number;
  act: Clip;
  seed: number;
  calm: boolean;
}
/** Who goes along these lines: one for so many metres near the player, at most so many, how fast in m/s, and how far to the right of the line on the way there and back. */
export interface Habit {
  every: number;
  most: number;
  pace: readonly [number, number];
  right: number;
  left: number;
  acts: readonly [quick: string, calm: string];
  seed: number;
}
export interface Spot {
  x: number;
  y: number;
  z: number;
  face: number;
  rise: number;
}
const REACH = 240,
  SIZE = [0.95, 1.04] as const,
  HIDDEN = 0.6,
  APART = 6;
const wanted = (metres: number, { every, most }: Pick<Habit, "every" | "most">): number =>
  Math.min(most, Math.round(metres / every));
/** People who go along lines near the player, one way or the other, and never leave them. */
export const goers = (
  net: readonly Piste[],
  folk: Pick<Company, "list">,
  habit: Habit,
  height: (x: number, y: number) => number | null,
  draw: (p: Goer, at: Spot) => void,
) => {
  const chance = lots(habit.seed),
    between = ([a, b]: readonly [number, number]) => a + (b - a) * chance(),
    can = folk.list.flatMap((k, n) => (k.acts[habit.acts[0]] ? [n] : [])),
    out: Goer[] = [];
  let looked = [1e9, 1e9],
    metres = 0,
    close: number[] = [],
    full = false;
  const look = (): void => {
    if (Math.hypot(looked[0] - me.x, looked[1] - me.y) < 30) return;
    looked = [me.x, me.y];
    const inside = net.map((t) =>
      near(t, me.x, me.y, REACH) ? t.at.filter(([x, y]) => Math.hypot(x - me.x, y - me.y) < REACH).length : 0,
    );
    close = inside.flatMap((n, k) => (n ? [k] : []));
    metres = inside.reduce((a, n) => a + n * APART, 0);
    if (!close.length) full = false;
  };
  const start = (): Run | null => {
    const trail = close[Math.floor(chance() * close.length)],
      run = { trail, s: chance() * longOf(net[trail]), forth: chance() < 0.55 },
      p = placeOn(net, run),
      far = Math.hypot(p.x - me.x, p.y - me.y),
      seen = Math.cos(Math.atan2(p.y - me.y, p.x - me.x) - me.look) > 0.4;
    return far < REACH && far > 12 && (!full || !seen || far > REACH * HIDDEN) ? run : null;
  };
  const come = (run: Run): Goer => {
    const kind = can[Math.floor(chance() * can.length)],
      pace = between(habit.pace),
      calm = chance() < 0.5,
      [first, count, fps, speed] = folk.list[kind].acts[habit.acts[calm ? 1 : 0]];
    return {
      run,
      pace,
      kind,
      size: between(SIZE),
      act: [first, count, fps * (0.4 + (0.6 * pace) / speed), chance() * count],
      seed: Math.floor(chance() * 4096),
      calm,
    };
  };
  return (dt: number, out_: boolean): void => {
    look();
    const want = out_ && can.length && close.length ? wanted(metres, habit) : 0;
    while (out.length > want) out.pop();
    for (let k = 0; k < (full ? 1 : habit.most) && out.length < want; k += 1) {
      const run = start();
      if (run) out.push(come(run));
    }
    if (want && out.length === want) full = true;
    for (let k = out.length - 1; k >= 0; k -= 1) {
      const p = out[k];
      p.run = onward(net, p.run, p.pace * dt, chance());
      const spot = placeOn(net, p.run, p.run.forth ? habit.right : habit.left),
        dx = spot.x - me.x,
        dy = spot.y - me.y;
      if (Math.hypot(dx, dy) > REACH * 1.15) {
        out.splice(k, 1);
        continue;
      }
      const c = Math.cos(spot.face),
        s = Math.sin(spot.face),
        over = me.lift < 3 ? aside(dx * c + dy * s, dx * s - dy * c) : 0,
        x = spot.x + s * over,
        y = spot.y - c * over,
        z = height(x, y);
      if (z !== null)
        draw(p, {
          x,
          y,
          z,
          face: spot.face,
          rise: Math.atan(((height(x + c, y + s) ?? z) - (height(x - c, y - s) ?? z)) / 2),
        });
    }
  };
};
