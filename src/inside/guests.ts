import type { Put } from "./furnish.ts";
import { on, type Plan, type Point, type Room, type Segment, type Story } from "./plan.ts";

export interface Guest { x: number; y: number; z: number; face: number; act: "stand" | "talk" | "hear" | "phone" | "sit"; r: number }
export interface Rider { ramp: number; side: -1 | 1; at: number; act: "stand" | "phone" }
const lots = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const ROUND = [0.4, 0.4 + Math.PI / 2 + 0.12, 0.4 + Math.PI - 0.1, 0.4 + Math.PI * 1.5 + 0.06], CHAIR = 0.6, BODY = 0.27, LINE = 0.72, LOOK = 0.85;
const near = ([ax, ay, bx, by]: Segment, x: number, y: number) => { const dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - dx * u, y - ay - dy * u); };
const SEATS: Record<string, { spots: Point[]; often: number }> = { bench: { spots: [[-0.6, 0], [0, 0], [0.6, 0]], often: 0.5 }, sofa: { spots: [[-0.4, 0.05], [0.4, 0.05]], often: 0.55 }, armchair: { spots: [[0, 0.05]], often: 0.55 } };
const busy = (r: Room) => (r.group === "food" ? 0.8 : r.group === "market" ? 0.6 : 0.35);

/** Everybody in the halls who is not walking: on seats, at the till, in line, at the shelves, before the windows. */
export const guests = (s: Story, puts: readonly Put[], plan: Plan, seed = s.level + 1): Guest[] => {
  const chance = lots(seed * 5381 + 29), out: Guest[] = [], here = puts.filter((p) => Math.abs(p.z - s.floor) < 1.5), hard = [...s.walls, ...s.rails, ...s.rooms.flatMap((r) => (r.shut ? r.front : [...r.solid, ...r.glass]))];
  const free = (x: number, y: number, gap = BODY + 0.12, but?: Put) => hard.every((w) => near(w, x, y) > gap) && here.every((p) => p === but || Math.hypot(p.x - x, p.y - y) > p.r + gap - 0.05) && out.every((g) => Math.hypot(g.x - x, g.y - y) > 0.55) && !plan.ramps.some((r) => near([...r.low, ...r.high], x, y) < plan.half + 0.9);
  const add = (x: number, y: number, face: number, act: Guest["act"]) => { out.push({ x, y, z: s.floor, face, act, r: BODY }); };
  const from = (p: Put, a: number, b: number): Point => [p.x - Math.sin(p.turn) * a + Math.cos(p.turn) * b, p.y + Math.cos(p.turn) * a + Math.sin(p.turn) * b];
  for (const p of here) {
    const seat = SEATS[p.id];
    if (seat) for (const [a, b] of seat.spots) if (chance() < seat.often) { const [x, y] = from(p, a, b); add(x, y, p.turn, "sit"); }
    if (p.id === "food_table" && chance() < 0.7) for (const a of ROUND) if (chance() < 0.6) { const [x, y] = from(p, Math.sin(a) * CHAIR, Math.cos(a) * CHAIR); add(x, y, Math.atan2(p.y - y, p.x - x), "sit"); }
  }
  for (const r of s.rooms) {
    if (r.shut || !r.door) continue;
    const own = here.filter((p) => on(r.floor, p.x, p.y)), till = own.find((p) => p.id === "till"), inside = ([x, y]: Point, but?: Put) => on(r.floor, x, y) && free(x, y, undefined, but);
    if (till) {
      const back = from(till, 0.1, -0.75);
      if (inside(back, till)) add(...back, till.turn, "stand");
      const many = Math.floor(chance() * (busy(r) * 9));
      for (let k = 0; k < many; k += 1) { const [x, y] = from(till, 0.12 * Math.sin(k * 2.1), 0.85 + k * LINE); if (!inside([x, y], till)) break; add(x, y, till.turn + Math.PI + (chance() - 0.5) * 0.3, chance() < 0.35 ? "phone" : "stand"); }
    }
    for (const p of own) {
      if (p.id === "till" || SEATS[p.id] || p.id === "food_table" || chance() > 0.12 + busy(r) * 0.25) continue;
      const [x, y] = from(p, (chance() - 0.5) * p.w * 0.5, p.d / 2 + 0.5 + BODY);
      if (inside([x, y], p)) add(x, y, p.turn + Math.PI, "stand");
    }
    for (const w of r.glass) {
      const long = Math.hypot(w[2] - w[0], w[3] - w[1]), ux = (w[2] - w[0]) / (long || 1), uy = (w[3] - w[1]) / (long || 1), side = on(r.floor, w[0] + ux * long / 2 - uy * 0.4, w[1] + uy * long / 2 + ux * 0.4) ? -1 : 1;
      for (let d = 1 + chance() * 3; d < long - 0.8; d += 4 + chance() * 9) {
        const x = w[0] + ux * d - uy * LOOK * side, y = w[1] + uy * d + ux * LOOK * side, face = Math.atan2(-ux * side, uy * side);
        if (!on(s.plates, x, y) || !free(x, y, 0.5)) continue;
        const act = chance();
        add(x, y, face + (chance() - 0.5) * 0.5, act < 0.6 ? "stand" : "phone");
        const mx = x + ux * 0.7, my = y + uy * 0.7;
        if (act < 0.35 && on(s.plates, mx, my) && free(mx, my, 0.5)) { out[out.length - 1].act = "hear"; out[out.length - 1].face = face - 0.7 * side; add(mx, my, face + 0.7 * side, "talk"); }
      }
    }
  }
  return out;
};
export const riders = (plan: Plan): Rider[] => {
  const chance = lots(4711), out: Rider[] = [];
  plan.ramps.forEach((_, ramp) => { for (const side of [-1, 1] as const) for (let at = chance() * 0.3; at < 1; at += 0.16 + chance() * 0.34) out.push({ ramp, side, at, act: chance() < 0.3 ? "phone" : "stand" }); });
  return out;
};
