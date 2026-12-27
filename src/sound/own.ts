import { sounds } from "../games/sounds.ts";
import type { Ramp } from "../inside/plan.ts";
import rows from "./own.json" with { type: "json" };
import { worn } from "./mix.ts";
import { type Heard, recorded } from "./recorded.ts";

/** What a ride without an engine sounds like: it `runs` from a speed on, is as loud as it gets at `full`, and `stops` with a sound of its own. */
interface Row {
  runs: Heard;
  on?: string;
  from: number;
  full: number;
  stops?: Heard;
}
const table = rows as Record<string, Row>,
  HARD = 0.5,
  ENDS = 0.15;
/** How loud it runs at that speed in m/s. */
export const runs = ({ from, full }: Pick<Row, "from" | "full">, speed: number): number =>
  Math.min(1, Math.max(0, (speed - from) / (full - from))) ** 0.6;
/** How far it is to the nearest escalator, in metres, and where the nearest spot of it lies. */
export const nearestRamp = (
  ramps: readonly Pick<Ramp, "low" | "high" | "levels">[],
  x: number,
  y: number,
  level: number,
): { x: number; y: number; far: number } | null => {
  let best: { x: number; y: number; far: number } | null = null;
  for (const {
    low: [ax, ay],
    high: [bx, by],
    levels,
  } of ramps) {
    if (!levels.includes(level)) continue;
    const dx = bx - ax,
      dy = by - ay,
      k = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))),
      px = ax + dx * k,
      py = ay + dy * k,
      far = Math.hypot(px - x, py - y);
    if (!best || far < best.far) best = { x: px, y: py, far };
  }
  return best;
};
export interface Now {
  ride: string;
  speed: number;
  ice: boolean;
  stop: number;
  x: number;
  y: number;
  look: number /** The escalators of the hall he is in. */;
  ramps: readonly Ramp[] | null;
  level: number;
}
/** The sounds of what he rides without an engine, and of the escalators beside him. */
export const own = () => {
  const real = recorded(sounds()),
    loops = new Map<Heard, ReturnType<typeof real.runs>>();
  let on: Heard | null = null,
    braked = false,
    glides = 0,
    last = 0;
  const loop = (event: Heard, ...much: Parameters<ReturnType<typeof real.runs>>): void => {
    let run = loops.get(event);
    if (!run) loops.set(event, (run = real.runs(event)));
    run(...much);
  };
  return ({ ride, speed, ice, stop, x, y, look, ramps, level }: Now): void => {
    const t = performance.now() / 1000,
      dt = Math.min(0.1, t - last);
    last = t;
    const row = table[ride] as Row | undefined,
      may = row && (row.on !== "ice" || ice) ? row : null;
    if (on && on !== may?.runs) {
      loop(on, 0);
      on = null;
    }
    if (may) {
      if (on !== may.runs) {
        on = may.runs;
        if (may.stops) real.wants(may.stops);
      }
      const slides = stop > HARD && speed > may.from;
      glides = slides || speed < may.from ? 0 : glides + dt;
      loop(
        on,
        slides ? 0 : runs(may, speed) * worn(glides, 0.45),
        undefined,
        0.92 + 0.16 * Math.min(1, speed / may.full),
      );
      if (slides && !braked && may.stops) real.say(may.stops, undefined, { much: runs(may, speed) });
      braked = slides || (braked && stop > ENDS);
    }
    const near = ramps && nearestRamp(ramps, x, y, level);
    if (near)
      loop("escalator", 1, {
        left: near.far < 0.5 ? 0 : Math.sin(Math.atan2(near.y - y, near.x - x) - look),
        far: near.far,
      });
    else if (loops.has("escalator")) loop("escalator", 0);
  };
};
