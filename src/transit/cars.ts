import kinds from "./kinds.json" with { type: "json" };
import rules from "./rules.json" with { type: "json" };
import { type Path, rail, spot, TUNNEL } from "./timetable.ts";

export const { cars, each, long, wide, parts } = kinds.train as unknown as { cars: number; each: number; long: number; wide: number; parts: [id: string, head: number, tail: number][] };
const { deep } = rules.train;
export const places = (path: Path, s: number) => Array.from({ length: cars }, (_, c) => parts.map(([id, head, tail]) => {
  const tip = s + long / 2 - c * each, on = (d: number) => { const p = spot(path, tip - d); return [p.x, p.y, rail(path, tip - d)]; }, a = on(head), b = on(tail), l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, hidden = [-deep, 0, deep].every((d) => spot(path, tip - head + d).kind === TUNNEL);
  return { id, x: a[0], y: a[1], z: a[2], dx: (a[0] - b[0]) / l, dy: (a[1] - b[1]) / l, rise: (a[2] - b[2]) / l, hidden };
})).flat();
