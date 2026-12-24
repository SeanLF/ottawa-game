import type { Put } from "./furnish.ts";
import { on, type Plan, type Point, type Room, type Segment, type Story } from "./plan.ts";

export interface Setting { x: number; y: number; kind: "pair" | "divider" | "tree" }
export interface Court { turn: number; settings: Setting[] }
const FOODS = 5, REACH = 30, PATH = 1.7, EDGE = 2.4, ACROSS = 2.2, BLOCK = 6.9, ROW = 3, FINE = 1.2, STALL = 130, INSET = 0.5, BOARD = 1.05, HANG = 2.16, DEEP = 5.6;
const SERVES = new Set(["fast_food", "kitchen", "cafe", "restaurant", "food_court"]), WIDE: Record<string, number> = { counter_hot: 2.2, counter_till: 1.8 }, ORDER = ["counter_hot", "counter_till", "counter_hot"], TABLES = ["dine", "dine_two", "dine", "dine_free", "dine_two", "dine"];
const near = ([ax, ay, bx, by]: Segment, x: number, y: number) => { const dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - dx * u, y - ay - dy * u); };
const least = (list: readonly number[]) => list.reduce((a, b) => Math.min(a, b), 99);
const middle = ([ax, ay, bx, by]: Segment): Point => [(ax + bx) / 2, (ay + by) / 2];
const mean = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
export const serves = (r: Room): boolean => r.group === "food" && !r.shut && SERVES.has(r.kind);
/** A food room so small that its whole front is the counter. */
export const stall = (r: Room): boolean => r.group === "food" && r.area < STALL;

const seatedIn = (s: Story, plan: Plan): Court | undefined => {
  const doors = s.rooms.filter((r) => serves(r) && r.door).map((r) => middle(r.door as Segment));
  if (doors.length < FOODS) return undefined;
  const paths = s.ways.flatMap((w): Segment[] => { const l: Segment[] = []; for (let k = 6; k < w.length; k += 2) l.push([w[k - 2], w[k - 1], w[k], w[k + 1]]); return l; }), hard = [...s.walls, ...s.rails, ...s.rooms.flatMap((r) => r.front)], ramps = plan.ramps.filter((r) => r.levels.includes(s.level)).map((r): Segment => [...r.low, ...r.high]);
  const clear = (x: number, y: number) => doors.filter(([a, b]) => Math.hypot(a - x, b - y) < REACH).length >= FOODS && on(s.plates, x, y) && least(paths.map((e) => near(e, x, y))) > PATH && least(hard.map((e) => near(e, x, y))) > EDGE && least(ramps.map((e) => near(e, x, y))) > plan.half + EDGE;
  const spots: Point[] = [], reach = (k: number): [number, number] => [Math.min(...doors.map((d) => d[k])) - REACH, Math.max(...doors.map((d) => d[k])) + REACH], [x0, x1] = reach(0), [y0, y1] = reach(1);
  for (let x = x0; x < x1; x += FINE) for (let y = y0; y < y1; y += FINE) if (clear(x, y)) spots.push([x, y]);
  if (spots.length < 60) return undefined;
  const mx = mean(spots.map((p) => p[0])), my = mean(spots.map((p) => p[1])), xx = mean(spots.map((p) => (p[0] - mx) ** 2)), yy = mean(spots.map((p) => (p[1] - my) ** 2)), xy = mean(spots.map((p) => (p[0] - mx) * (p[1] - my))), turn = Math.atan2(2 * xy, xx - yy) / 2, c = Math.cos(turn), q = Math.sin(turn);
  const at = (a: number, b: number): Point => [mx - q * a + c * b, my + c * a + q * b], fits = (a: number, b: number, wide: number, deep: number) => [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => clear(...at(a + i * wide, b + j * deep)))), settings: Setting[] = [];
  for (let i = -8; i <= 8; i += 1) for (let j = -16; j <= 16; j += 1) {
    const a = i * BLOCK, b = j * ROW, [x, y] = at(a, b), [u, v] = at(a + BLOCK / 2, b);
    if (fits(a, b, ACROSS, 0.95)) settings.push({ x, y, kind: "pair" });
    if (fits(a + BLOCK / 2, b, 0.3, 1.2)) settings.push({ x: u, y: v, kind: (((i + 20) * 2 + j + 32) % 3) === 0 ? "tree" : "divider" });
  }
  return { turn, settings };
};
/** The plan with a place to eat in the middle of every hall that has enough food around it. */
export const courted = (plan: Plan): Plan => ({ ...plan, stories: plan.stories.map((s) => { const court = seatedIn(s, plan); return court ? { ...s, court } : s; }) });
/** How far a point is from the nearest thing of the eating hall. */
export const away = (s: Story, x: number, y: number): number => least((s.court?.settings ?? []).map((o) => Math.hypot(o.x - x, o.y - y) - (o.kind === "pair" ? 2.1 : 1.2)));
const thing = (id: string, x: number, y: number, z: number, turn: number, w: number, d: number, more: Partial<Put> = {}): Put => ({ id, x, y, z, turn, r: Math.min(0.75, Math.max(w, d) / 2), w, d, ...more });
/** Tables and planting of the eating hall: tables for four, or long shared tables in the garden. */
export const eating = (s: Story, garden: boolean): Put[] => {
  if (!s.court) return [];
  const { turn, settings } = s.court, side = (o: Setting, a: number): Point => [o.x - Math.sin(turn) * a, o.y + Math.cos(turn) * a];
  return settings.flatMap((o, k): Put[] => {
    if (o.kind === "tree") return [thing("tree", o.x, o.y, s.floor, k * 1.7, 1.2, 1.2, { size: 0.92 })];
    if (o.kind === "divider") return [thing("divider", o.x, o.y, s.floor, turn + Math.PI / 2, 2.5, 0.55)];
    if (garden) return [thing("long_table", o.x, o.y, s.floor, turn, 3.2, 1.84)];
    return [-1, 1].map((e, q) => { const [x, y] = side(o, e * ACROSS / 2); return thing(TABLES[(k * 5 + q * 3) % TABLES.length], x, y, s.floor, turn, 1.2, 1.84, { r: 0.7 }); });
  });
};
/** The counters of a food room with their menus above: along the open front of a stall, across the room in a larger one. */
export const counters = (r: Room, z: number, into: (w: Segment) => Point): Put[] => {
  if (!serves(r) || !r.door) return [];
  const gate = r.door, small = stall(r), out: Put[] = [], n = into(gate), [mx, my] = middle(gate);
  const row = (w: Segment, depth: number, [nx, ny]: Point) => {
    const long = Math.hypot(w[2] - w[0], w[3] - w[1]), ux = (w[2] - w[0]) / long, uy = (w[3] - w[1]) / long, turn = Math.atan2(-ny, -nx), line: string[] = [];
    let used = 0;
    for (let k = 0; ; k += 1) { const id = ORDER[(k + (long < 4 ? 1 : 0)) % ORDER.length]; if (used + WIDE[id] > long - 0.1) { if (used + WIDE.counter_till <= long - 0.1) { line.push("counter_till"); used += WIDE.counter_till; } break; } line.push(id); used += WIDE[id]; }
    let d = (long - used) / 2;
    for (const id of line) {
      const x = w[0] + ux * (d + WIDE[id] / 2) + nx * depth, y = w[1] + uy * (d + WIDE[id] / 2) + ny * depth;
      d += WIDE[id];
      if (on(r.floor, x + nx * 0.6, y + ny * 0.6)) out.push(thing(id, x, y, z, turn, WIDE[id], 0.86));
    }
    const boards = Math.max(1, Math.floor(used / 3));
    for (let k = 0; k < boards && out.length; k += 1) { const e = (long - used) / 2 + (used * (k + 0.5)) / boards, x = w[0] + ux * e + nx * (depth + BOARD - INSET), y = w[1] + uy * e + ny * (depth + BOARD - INSET); if (on(r.floor, x, y)) out.push(thing("menu", x, y, z + HANG, turn, 2.7, 0.06)); }
  };
  if (small) {
    const ux = -n[1], uy = n[0], line = [gate, ...r.glass].flatMap(([ax, ay, bx, by]): Point[] => [[ax, ay], [bx, by]]).filter(([x, y]) => Math.abs((x - mx) * n[0] + (y - my) * n[1]) < 0.6).map(([x, y]) => (x - mx) * ux + (y - my) * uy), a = Math.min(...line), b = Math.max(...line);
    row([mx + ux * a, my + uy * a, mx + ux * b, my + uy * b], INSET, n);
  }
  if (!out.length) {
    const deep = [DEEP, 4.4, 3.4, 2.6].find((d) => on(r.floor, mx + n[0] * (d + 2), my + n[1] * (d + 2))) ?? 2.2, ends = [-1, 1].map((e) => { let a = 0; while (a < 7 && on(r.floor, mx + n[0] * deep - n[1] * e * (a + 1.2), my + n[1] * deep + n[0] * e * (a + 1.2))) a += 0.2; return e * a; }), at = (a: number): Point => [mx - n[1] * a, my + n[0] * a];
    if (ends[1] - ends[0] > 1.9) row([...at(ends[0]), ...at(ends[1])], deep, n);
  }
  return out;
};
/** The plants in the boxes between the tables. */
export const greens = (s: Story): { x: number; y: number; z: number; turn: number; size: number; sort: "fern" | "pink" | "sedge" }[] => {
  if (!s.court) return [];
  const { turn, settings } = s.court, ux = Math.cos(turn), uy = Math.sin(turn);
  return settings.filter((o) => o.kind === "divider").flatMap((o, k) => Array.from({ length: 9 }, (_, q) => { const a = (q - 4) * 0.255; return { x: o.x + ux * a - uy * 0.05 * (q % 2 ? 1 : -1), y: o.y + uy * a + ux * 0.05 * (q % 2 ? 1 : -1), z: s.floor + 0.66, turn: q * 1.9 + k, size: 0.62 + ((q * 7 + k) % 5) * 0.07, sort: (["fern", "pink", "fern", "sedge", "fern"] as const)[(q + k) % 5] }; }));
};
