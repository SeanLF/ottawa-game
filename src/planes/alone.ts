import { z } from "zod";
import { GRAVE } from "../taking/grave.ts";
import raw from "./open.json" with { type: "json" };

/** Open fields and wide water around the city, east, north and the height of the ground: more than 150 m to the nearest house, road, tree or bank, found once in the far city's own map. */
export const open = z
  .array(z.tuple([z.number(), z.number(), z.number(), z.enum(["field", "water"])]))
  .min(20)
  .parse(raw);
export type Open = (typeof open)[number];
/** A plane that nobody sits in: a slow turn, and down in a field or in the river. */
export interface Alone {
  x: number;
  y: number;
  z: number;
  v: number;
  face: number;
  pitch: number;
  bank: number;
  dives: boolean;
  goal: Open;
}
const HILL = { x: -200, y: 400 },
  KEEPS = 900,
  OUT = 2500,
  TURN = 0.11,
  /** Beside the Hill it turns away sharply. */ SHARP = 0.32,
  BESIDE = 2100,
  STEEP = 0.5,
  CLIMBS = 0.32,
  LOFTY = 330,
  SLOW = 100,
  TRIES = 14,
  LONGEST = 420,
  G = 9.81;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
/** Parliament Hill and the War Memorial, with room around them. */
export const hallowed = ({ x, y }: { x: number; y: number }, far = KEEPS): boolean =>
  Math.hypot(x - HILL.x, y - HILL.y) < far || Math.hypot(x - GRAVE.x, y - GRAVE.y) < far;
export const onward = (a: Alone, dt: number): Alone => {
  const share = (rate: number): number => 1 - Math.exp(-rate * dt),
    [gx, gy, gz] = a.goal,
    far = Math.hypot(gx - a.x, gy - a.y),
    off = wrap(Math.atan2(gy - a.y, gx - a.x) - a.face),
    high = a.z - gz;
  const dives = a.dives || (Math.abs(off) < 0.1 && far < high / Math.tan(STEEP) + a.v),
    most = hallowed(a, BESIDE) ? SHARP : TURN,
    /** It lies inside the circle that it can turn: first straight on, for more room. */ tight =
      far < (2.3 * a.v * Math.abs(Math.sin(off))) / most,
    turn = tight && !hallowed(a, BESIDE) ? 0 : clamp(off * 0.9, -most, most),
    v = a.v + clamp(SLOW - a.v, -14 * dt, 5 * dt),
    pitch =
      a.pitch +
      ((dives ? -Math.atan2(high, Math.max(1, far)) : clamp((gz + LOFTY - a.z) * 0.004, -0.14, CLIMBS)) - a.pitch) *
        share(dives ? 2.2 : 1),
    flat = v * Math.cos(pitch) * dt;
  return {
    ...a,
    dives,
    v,
    pitch,
    face: wrap(a.face + turn * dt),
    x: a.x + Math.cos(a.face) * flat,
    y: a.y + Math.sin(a.face) * flat,
    z: a.z + v * Math.sin(pitch) * dt,
    bank: a.bank + (Math.atan((-turn * v) / G) - a.bank) * share(1.2),
  };
};
export const down = (a: Alone): boolean => a.z <= a.goal[2];
/** The nearest open place that it can reach without passing over the Hill or the War Memorial, and that is out of his sight. */
export const alone = (from: Omit<Alone, "goal" | "dives">, places: readonly Open[] = open): Alone => {
  const near = places
    .map((goal) => ({ goal, far: Math.hypot(goal[0] - from.x, goal[1] - from.y) }))
    .filter(({ far }) => far > OUT)
    .sort((a, b) => a.far - b.far)
    .slice(0, TRIES);
  let best: Alone = { ...from, dives: false, goal: near[0].goal },
    least = Infinity;
  for (const { goal } of near) {
    let a: Alone = { ...from, dives: false, goal },
      t = 0,
      cost = 0,
      left = !hallowed(from);
    while (t < LONGEST && !down(a)) {
      a = onward(a, 0.25);
      t += 0.25;
      const over = hallowed(a);
      if (!over) left = true;
      else cost += left ? 1000 : 5;
    }
    cost += t + (down(a) ? 0 : 1e5) + Math.max(0, Math.hypot(a.x - goal[0], a.y - goal[1]) - 60) * 10;
    if (cost < least) [least, best] = [cost, { ...best, goal }];
  }
  return best;
};
