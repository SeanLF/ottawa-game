import { apart } from "../road/junction.ts";
import { type Path, spot } from "./timetable.ts";

/** Those that a shot or a blow can meet. */
export const coaches = (all: readonly Box[]): (Box & { model: string; tall: number })[] =>
  all.filter((b): b is Box & { model: string; tall: number } => b.model !== undefined && b.tall !== undefined);
export interface Box {
  id?: string /** What it is and how high, for whoever shoots at it. */;
  model?: string;
  tall?: number;
  flush?: boolean;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
  v: number /** How far its doors stand open, 0 to 1, for whoever hears them; -1 for the rear parts of a bus. */;
  door?: number;
}
export interface Lights {
  at: (x: number, y: number) => number[];
  green: (light: number, dx: number, dy: number) => boolean;
}
export interface Seen {
  gap: number;
  what: "road" | "light" | "vehicle";
}
const STEP = 1.5;
const covers = (b: Box, x: number, y: number, room: number): boolean => {
  const ox = x - b.x,
    oy = y - b.y,
    along = ox * b.dx + oy * b.dy,
    side = Math.abs(oy * b.dx - ox * b.dy);
  return along < b.front + 0.4 && along > b.rear - 0.4 && side < b.wide / 2 + room;
};
export const sight = (
  path: Path,
  nose: number,
  v: number,
  half: number,
  others: Box[],
  lights: Lights | null,
  bold: boolean,
): Seen => {
  const end = Math.min(42, 7 + v * 3.2),
    first = spot(path, nose),
    passed = new Set(lights?.at(first.x, first.y) ?? []);
  for (let d = 0.6; d <= end; d += STEP) {
    if (nose + d > path.long) break;
    const p = spot(path, nose + d);
    for (const k of lights?.at(p.x, p.y) ?? []) {
      if (passed.has(k)) continue;
      passed.add(k);
      if (!lights?.green(k, first.dx, first.dy) && d > (v * v) / 8) return { gap: d + 1.2, what: "light" };
    }
    for (const b of others) {
      const same = b.dx * p.dx + b.dy * p.dy;
      if (bold && same < 0.85) continue;
      if (covers(b, p.x, p.y, same < -0.3 ? half - 0.75 : half - 0.15))
        return { gap: Math.max(0.05, d - 0.4), what: "vehicle" };
    }
  }
  return { gap: Infinity, what: "road" };
};
export const clash = (a: Box, b: Box): boolean => {
  const far = Math.hypot(a.x - b.x, a.y - b.y);
  if (far > 30 || apart(a.z - b.z, far)) return false;
  for (const [p, q] of [
    [a, b],
    [b, a],
  ])
    for (let d = p.rear; d <= p.front; d += 1.5)
      if (covers(q, p.x + p.dx * d, p.y + p.dy * d, p.wide / 2 - 0.2)) return true;
  return false;
};
