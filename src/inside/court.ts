import type { Put } from "./furnish.ts";
import table from "./court.json" with { type: "json" };
import { on, type Plan, type Point, type Room, type Segment, type Story } from "./plan.ts";

/** One thing that stands in the eating hall: its middle, the way it looks, how wide it is and how deep. */
interface Setting {
  id: string;
  x: number;
  y: number;
  turn: number;
  w: number;
  d: number;
}
export interface Court {
  turn: number;
  settings: Setting[];
}
const {
    foods: FOODS,
    reach: REACH,
    least: LEAST,
    path: PATH,
    edge: EDGE,
    queue: QUEUE,
    block: BLOCK,
    row: ROW,
    group: GROUP,
    aisle: AISLE,
    fine: FINE,
    scan: SCAN,
  } = table,
  SIZE = table.size as unknown as Record<string, [w: number, d: number]>,
  GAP = table.gap as Record<string, number>,
  GARDEN = table.garden as Record<string, string>,
  ROWS = table.rows as unknown as [at: number, id: string][][],
  STALL = 130,
  INSET = 0.5,
  BOARD = 1.05,
  HANG = 2.16,
  DEEP = 5.6,
  TOUCH = 0.12,
  /** Nothing stands alone: metres to at least three others. */ COMPANY = 4.2;
const SERVES = new Set(["fast_food", "kitchen", "cafe", "restaurant", "food_court"]),
  WIDE: Record<string, number> = { counter_hot: 2.2, counter_till: 1.8 },
  ORDER = ["counter_hot", "counter_till", "counter_hot"];
const near = ([ax, ay, bx, by]: Segment, x: number, y: number) => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
const least = (list: readonly number[]) => list.reduce((a, b) => Math.min(a, b), 99);
const middle = ([ax, ay, bx, by]: Segment): Point => [(ax + bx) / 2, (ay + by) / 2];
export const serves = (r: Room): boolean => r.group === "food" && !r.shut && SERVES.has(r.kind);
/** A food room so small that its whole front is the counter. */
export const stall = (r: Room): boolean => r.group === "food" && r.area < STALL;

const round = (k: number, n: number): number => ((k % n) + n) % n;
/** The largest pieces of free floor, each as a list of places on a grid. */
const pieces = (spots: readonly Point[]): Point[][] => {
  const key = ([x, y]: Point): string => `${Math.round(x / FINE)},${Math.round(y / FINE)}`,
    left = new Map(spots.map((p) => [key(p), p])),
    out: Point[][] = [];
  for (const first of spots) {
    if (!left.delete(key(first))) continue;
    const own = [first];
    for (const [x, y] of own)
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const k = key([x + i * FINE, y + j * FINE]),
          p = left.get(k);
        if (p) {
          left.delete(k);
          own.push(p);
        }
      }
    if (own.length * FINE ** 2 > LEAST) out.push(own);
  }
  return out;
};
/** Rows of tables in groups with a cross aisle between them, side by side in blocks, and between the blocks a line of counters, booths and planting. They run along the longest way beside them. */
const seatedIn = (s: Story, plan: Plan): Court | undefined => {
  const stalls = s.rooms.filter((r) => serves(r) && r.door).map((r) => middle(r.door as Segment));
  if (stalls.length < FOODS) return undefined;
  const paths = s.ways.flatMap((w): Segment[] => {
      const l: Segment[] = [];
      for (let k = 6; k < w.length; k += 2) l.push([w[k - 2], w[k - 1], w[k], w[k + 1]]);
      return l;
    }),
    hard = [...s.walls, ...s.rails, ...s.rooms.flatMap((r) => r.front)],
    ramps = plan.ramps.filter((r) => r.levels.includes(s.level)).map((r): Segment => [...r.low, ...r.high]);
  const clear = (x: number, y: number): boolean =>
    stalls.filter(([a, b]) => Math.hypot(a - x, b - y) < REACH).length >= FOODS &&
    on(s.plates, x, y) &&
    least(paths.map((e) => near(e, x, y))) > PATH &&
    least(hard.map((e) => near(e, x, y))) > EDGE &&
    least(stalls.map(([a, b]) => Math.hypot(a - x, b - y))) > QUEUE &&
    least(ramps.map((e) => near(e, x, y))) > plan.half + EDGE;
  const spots: Point[] = [],
    reach = (k: number): [number, number] => [
      Math.min(...stalls.map((d) => d[k])) - REACH,
      Math.max(...stalls.map((d) => d[k])) + REACH,
    ],
    [x0, x1] = reach(0),
    [y0, y1] = reach(1);
  for (let x = x0; x < x1; x += FINE) for (let y = y0; y < y1; y += FINE) if (clear(x, y)) spots.push([x, y]);
  const free = pieces(spots).flat(),
    long = ([ax, ay, bx, by]: Segment): number => Math.hypot(bx - ax, by - ay),
    beside = paths.filter((e) => free.some(([x, y]) => near(e, x, y) < PATH + FINE)).sort((a, b) => long(b) - long(a));
  if (!beside.length) return undefined;
  const [px, py, qx, qy] = beside[0],
    turn = Math.atan2(qy - py, qx - px),
    c = Math.cos(turn),
    q = Math.sin(turn),
    at = (a: number, b: number): Point => [px - q * a + c * b, py + c * a + q * b],
    own = free.map(([x, y]): Point => [-q * (x - px) + c * (y - py), c * (x - px) + q * (y - py)]),
    ends = (k: 0 | 1): [number, number] => [Math.min(...own.map((p) => p[k])), Math.max(...own.map((p) => p[k]))],
    [a0, a1] = ends(0),
    [b0, b1] = ends(1);
  const settings: Setting[] = [],
    fits = (a: number, b: number, wide: number, deep: number): boolean =>
      own.some((p) => Math.hypot(p[0] - a, p[1] - b) < FINE) &&
      [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => clear(...at(a + (i * wide) / 2, b + (j * deep) / 2))));
  const put = (id: string, a: number, b: number, across: boolean): boolean => {
    const [w, d] = SIZE[id];
    if (!fits(a, b, across ? d : w, across ? w : d)) return false;
    const [x, y] = at(a, b);
    settings.push({ id, x, y, turn: across ? turn + Math.PI / 2 : turn, w, d });
    return true;
  };
  const wall = a0 > 0 ? a0 + SIZE.dine[1] : 0,
    tall = GROUP * ROW + AISLE;
  for (let i = Math.floor((a0 - wall) / BLOCK) - 1; wall + i * BLOCK < a1 + BLOCK; i += 1)
    for (let g = Math.floor(b0 / tall) - 1; g * tall < b1; g += 1) {
      const mid = wall + (i + 0.35) * BLOCK,
        from = g * tall,
        to = from + GROUP * ROW - TOUCH,
        kinds = table.lines[round(i, table.lines.length)],
        first = round(i + g, 3) ? [] : table.ends;
      for (let j = 0; j < GROUP; j += 1)
        for (const [a, id] of ROWS[round(i + j + g, ROWS.length)]) put(id, mid + a, from + (j + 0.5) * ROW, false);
      for (let b = from + TOUCH, k = 0; b < to; ) {
        const id = first[k] ?? kinds[(k - first.length) % kinds.length],
          across = id !== "booth",
          deep = SIZE[id][across ? 0 : 1];
        if (b + deep <= to && put(id, mid + BLOCK / 2, b + deep / 2, across)) {
          b += deep + GAP[id];
          k += 1;
        } else b += SCAN;
      }
    }
  return {
    turn,
    settings: settings.filter((o) => settings.filter((p) => Math.hypot(p.x - o.x, p.y - o.y) < COMPANY).length > 3),
  };
};
/** The plan with a place to eat in the middle of every hall that has enough food around it. */
export const courted = (plan: Plan): Plan => ({
  ...plan,
  stories: plan.stories.map((s) => {
    const court = seatedIn(s, plan);
    return court ? { ...s, court } : s;
  }),
});
/** How far a point is from the nearest thing of the eating hall. */
export const away = (s: Story, x: number, y: number): number =>
  least(
    (s.court?.settings ?? []).map((o) => {
      const dx = x - o.x,
        dy = y - o.y,
        c = Math.cos(o.turn),
        q = Math.sin(o.turn);
      return Math.hypot(
        Math.max(0, Math.abs(c * dy - q * dx) - o.w / 2),
        Math.max(0, Math.abs(c * dx + q * dy) - o.d / 2),
      );
    }),
  );
const thing = (
  id: string,
  x: number,
  y: number,
  z: number,
  turn: number,
  w: number,
  d: number,
  more: Partial<Put> = {},
): Put => ({ id, x, y, z, turn, r: Math.min(0.75, Math.max(w, d) / 2), w, d, ...more });
/** Everything in the eating hall. The winter garden has the same places in other wood. */
export const eating = (s: Story, garden: boolean): Put[] =>
  (s.court?.settings ?? []).map(({ id, x, y, turn, w, d }, k) =>
    thing(
      garden ? (GARDEN[id] ?? id) : id,
      x,
      y,
      s.floor,
      id === "tree" ? k * 1.7 : turn,
      w,
      d,
      id === "tree" ? { size: 0.92 } : {},
    ),
  );
/** The counters of a food room with their menus above: along the open front of a stall, across the room in a larger one. */
export const counters = (r: Room, z: number, into: (w: Segment) => Point): Put[] => {
  if (!serves(r) || !r.door) return [];
  const gate = r.door,
    small = stall(r),
    out: Put[] = [],
    n = into(gate),
    [mx, my] = middle(gate);
  const row = (w: Segment, depth: number, [nx, ny]: Point) => {
    const long = Math.hypot(w[2] - w[0], w[3] - w[1]),
      ux = (w[2] - w[0]) / long,
      uy = (w[3] - w[1]) / long,
      turn = Math.atan2(-ny, -nx),
      line: string[] = [];
    let used = 0;
    for (let k = 0; ; k += 1) {
      const id = ORDER[(k + (long < 4 ? 1 : 0)) % ORDER.length];
      if (used + WIDE[id] > long - 0.1) {
        if (used + WIDE.counter_till <= long - 0.1) {
          line.push("counter_till");
          used += WIDE.counter_till;
        }
        break;
      }
      line.push(id);
      used += WIDE[id];
    }
    let d = (long - used) / 2;
    for (const id of line) {
      const x = w[0] + ux * (d + WIDE[id] / 2) + nx * depth,
        y = w[1] + uy * (d + WIDE[id] / 2) + ny * depth;
      d += WIDE[id];
      if (on(r.floor, x + nx * 0.6, y + ny * 0.6)) out.push(thing(id, x, y, z, turn, WIDE[id], 0.86));
    }
    const boards = Math.max(1, Math.floor(used / 3));
    for (let k = 0; k < boards && out.length; k += 1) {
      const e = (long - used) / 2 + (used * (k + 0.5)) / boards,
        x = w[0] + ux * e + nx * (depth + BOARD - INSET),
        y = w[1] + uy * e + ny * (depth + BOARD - INSET);
      if (on(r.floor, x, y)) out.push(thing("menu", x, y, z + HANG, turn, 2.7, 0.06));
    }
  };
  if (small) {
    const ux = -n[1],
      uy = n[0],
      line = [gate, ...r.glass]
        .flatMap(([ax, ay, bx, by]): Point[] => [
          [ax, ay],
          [bx, by],
        ])
        .filter(([x, y]) => Math.abs((x - mx) * n[0] + (y - my) * n[1]) < 0.6)
        .map(([x, y]) => (x - mx) * ux + (y - my) * uy),
      a = Math.min(...line),
      b = Math.max(...line);
    row([mx + ux * a, my + uy * a, mx + ux * b, my + uy * b], INSET, n);
  }
  if (!out.length) {
    const deep = [DEEP, 4.4, 3.4, 2.6].find((d) => on(r.floor, mx + n[0] * (d + 2), my + n[1] * (d + 2))) ?? 2.2,
      ends = [-1, 1].map((e) => {
        let a = 0;
        while (a < 7 && on(r.floor, mx + n[0] * deep - n[1] * e * (a + 1.2), my + n[1] * deep + n[0] * e * (a + 1.2)))
          a += 0.2;
        return e * a;
      }),
      at = (a: number): Point => [mx - n[1] * a, my + n[0] * a];
    if (ends[1] - ends[0] > 1.9) row([...at(ends[0]), ...at(ends[1])], deep, n);
  }
  return out;
};
/** Where the soil is in the boxes that have some, and how large their plants are. */
const SOIL: Record<string, { up: number; size: number }> = {
  divider: { up: 0.66, size: 1 },
  perch: { up: 1.02, size: 0.55 },
};
/** The plants in the boxes between the tables. */
export const greens = (
  s: Story,
): { x: number; y: number; z: number; turn: number; size: number; sort: "fern" | "pink" | "sedge" }[] => {
  if (!s.court) return [];
  const { turn, settings } = s.court,
    ux = Math.cos(turn),
    uy = Math.sin(turn);
  return settings
    .filter((o) => o.id in SOIL)
    .flatMap((o, k) =>
      Array.from({ length: 9 }, (_, q) => {
        const a = (q - 4) * 0.255,
          { up, size } = SOIL[o.id];
        return {
          x: o.x + ux * a - uy * 0.05 * (q % 2 ? 1 : -1),
          y: o.y + uy * a + ux * 0.05 * (q % 2 ? 1 : -1),
          z: s.floor + up,
          turn: q * 1.9 + k,
          size: size * (0.62 + ((q * 7 + k) % 5) * 0.07),
          sort: (["fern", "pink", "fern", "sedge", "fern"] as const)[(q + k) % 5],
        };
      }),
    );
};
