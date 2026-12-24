import { on, type Plan, type Point, type Story } from "./plan.ts";

export interface Slat { x: number; y: number; ux: number; uy: number; open: boolean }
export interface Ceiling { slats: Slat[]; lamps: Point[] }
const STEP = 0.62, HALF = 1.9, APART = 2.3, ROWS = [-6.2, -3.2, 3.2, 6.2], EVERY = 5, LAMP = 2.5;
/** Where the timber band of a hall runs, and where the lamps beside it hang. */
export const ceiling = (s: Story, plan: Plan): Ceiling => {
  const slats: Slat[] = [], lamps: Point[] = [], hall = (x: number, y: number) => on(s.over, x, y) && !s.rooms.some((r) => on(r.floor, x, y)), stairs = (x: number, y: number) => plan.ramps.some((r) => r.levels[1] === s.level + 1 && Math.hypot((r.low[0] + r.high[0]) / 2 - x, (r.low[1] + r.high[1]) / 2 - y) < 5.5);
  for (const [kind, , , , ...way] of s.ways) {
    if (kind !== 1) continue;
    const others = slats.length;
    let step = 0;
    for (let k = 2; k < way.length; k += 2) {
      const ax = way[k - 2], ay = way[k - 1], long = Math.hypot(way[k] - ax, way[k + 1] - ay), ux = (way[k] - ax) / (long || 1), uy = (way[k + 1] - ay) / (long || 1);
      for (let d = 0; d < long; d += STEP) {
        const x = ax + ux * d, y = ay + uy * d;
        step += 1;
        if (step % EVERY === 0) for (const row of ROWS) { const lx = x + uy * row, ly = y - ux * row; if (hall(lx, ly) && !stairs(lx, ly) && lamps.every(([a, b]) => Math.hypot(a - lx, b - ly) > LAMP)) lamps.push([lx, ly]); }
        const open = [-HALF - 0.4, 0, HALF + 0.4].every((q) => hall(x + uy * q, y - ux * q)) && !stairs(x, y);
        if (open && slats.slice(0, others).every((o) => Math.hypot(o.x - x, o.y - y) > APART)) slats.push({ x, y, ux, uy, open });
      }
    }
  }
  return { slats, lamps: lamps.filter(([x, y]) => slats.every((o) => Math.abs((x - o.x) * o.uy - (y - o.y) * o.ux) > HALF + 0.35 || Math.abs((x - o.x) * o.ux + (y - o.y) * o.uy) > 0.7)) };
};
export const BAND = { half: HALF, step: STEP };
