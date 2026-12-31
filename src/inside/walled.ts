import type { Segment } from "./plan.ts";

const CELL = 2;
export const walled = (walls: readonly Segment[], reach: number): ((x: number, y: number) => boolean) => {
  const near = new Map<string, Segment[]>(),
    cell = (v: number): number => Math.floor(v / CELL);
  for (const w of walls) {
    const [ax, ay, bx, y1] = w;
    for (let i = cell(Math.min(ax, bx) - reach); i <= cell(Math.max(ax, bx) + reach); i += 1)
      for (let j = cell(Math.min(ay, y1) - reach); j <= cell(Math.max(ay, y1) + reach); j += 1) {
        const had = near.get(`${i},${j}`);
        if (had) had.push(w);
        else near.set(`${i},${j}`, [w]);
      }
  }
  return (x, y) =>
    (near.get(`${cell(x)},${cell(y)}`) ?? []).every(([ax, ay, bx, y1]) => {
      const dx = bx - ax,
        dy = y1 - ay,
        u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - ax - dx * u, y - ay - dy * u) > reach;
    });
};
