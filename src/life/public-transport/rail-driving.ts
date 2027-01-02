import { z } from "zod";
import { bends, driven } from "../../place/buildings/old-town/horse-driving.ts";
import type { Box } from "./bus-sightlines.ts";
import raw from "./rail-driving.json" with { type: "json" };
import { type Path, rail, spot } from "./timetable.ts";

const n = z.number().positive();
export const rule = z
  .strictObject({
    says: z.literal("Drive the train"),
    cab: z.strictObject({ side: z.number(), front: n, sill: n }),
    push: n,
    brake: n,
    drag: n,
    top: n,
    clearance: n,
    scan: n,
    sample: n,
    person: n,
    level: n,
    curve: n,
    halt: n,
    platform: n,
    hornAgain: n,
  })
  .parse(raw);
interface Person {
  x: number;
  y: number;
  z: number;
}
export const railRoom = (path: Path, nose: number, boxes: readonly Box[], people: readonly Person[]) => {
  const start = spot(path, nose),
    z = rail(path, nose),
    near = [...boxes, ...people].some((p) => Math.abs(p.x - start.x) + Math.abs(p.y - start.y) < rule.scan * 2);
  if (!near) return { room: Infinity, person: false };
  const p = { ...start };
  for (let d = 0; d <= rule.scan && nose + d <= path.long; d += rule.sample) {
    spot(path, nose + d, p);
    const high = path.z ? rail(path, nose + d) : z;
    const person = people.some(
      (q) => Math.abs(high - q.z) < rule.level && Math.hypot(p.x - q.x, p.y - q.y) < rule.person,
    );
    if (
      person ||
      boxes.some((q) => {
        const x = p.x - q.x,
          y = p.y - q.y,
          along = x * q.dx + y * q.dy;
        return (
          Math.abs(high - q.z) < rule.level &&
          along >= q.rear - rule.sample &&
          along <= q.front + rule.sample &&
          Math.abs(x * q.dy - y * q.dx) < q.wide / 2
        );
      })
    )
      return { room: Math.max(0, d - rule.clearance), person };
  }
  return { room: Infinity, person: false };
};
export const railSpeed = (path: Path, nose: number, v: number, wish: number, free: number, dt: number): number => {
  const a = spot(path, nose),
    b = spot(path, Math.min(path.long, nose + rule.curve));
  const bend = Math.atan2(a.dx * b.dy - a.dy * b.dx, a.dx * b.dx + a.dy * b.dy);
  return Math.min(bends(bend, rule.curve), driven(v, wish, rule, free, dt), free / Math.max(dt, 1e-6));
};
