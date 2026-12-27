import { manners } from "./manners.ts";

export const rescue = manners.rescue;
export type Truck = keyof typeof rescue.kinds;
export type Sort = "hurt" | "fire";
type Lamps = readonly [number, number, number][];
const rows = Object.entries(rescue.kinds) as [Truck, (typeof rescue.kinds)[Truck]][];
/** The lamps on the roof of anything with a siren. */
export const lampsOf = (model: string): Lamps =>
  ((rescue.kinds as Partial<Record<string, { lamps: number[][] }>>)[model] ?? manners.patrol).lamps as unknown as Lamps;
export const truckFor = (sort: Sort): Truck => rows.find(([, row]) => row.for === sort)![0];

interface Spot {
  x: number;
  y: number;
}
/** Somebody who lies there, or something that burns. */
export interface Need extends Spot {
  of: object;
  sort: Sort;
  since: number;
}
/** For whom somebody is called now: whoever has waited longest, when nobody is on the way there already and not too many are out. */
export const calledFor = <N extends Need>(
  needs: readonly N[],
  out: readonly (Spot & { sort: Sort })[],
  him: Spot,
  last: Partial<Record<Sort, number>>,
  t: number,
): N | null => {
  if (out.length >= rescue.most) return null;
  const waits = needs.filter(
    (n) =>
      t - n.since > rescue.kinds[truckFor(n.sort)].after &&
      t - (last[n.sort] ?? -Infinity) > rescue.again &&
      Math.hypot(n.x - him.x, n.y - him.y) < rescue.sees &&
      !out.some((o) => o.sort === n.sort && Math.hypot(o.x - n.x, o.y - n.y) < rescue.round),
  );
  return waits.reduce<N | null>((first, n) => (first && first.since <= n.since ? first : n), null);
};

export type Leg = readonly [way: number, forth: boolean];
interface Road {
  ends: readonly [number, number];
  lanes: readonly [forth: number, back: number];
  long: number;
  at: readonly number[];
  rank: number;
}
/** The nearest place on a road, how far along it lies, and on which side of the road the spot is: 1 on its left. */
export const nearest = (
  ways: readonly Road[],
  ids: Iterable<number>,
  { x, y }: Spot,
  within: number,
): { way: number; run: number; left: 1 | -1 } | null => {
  let best: { way: number; run: number; left: 1 | -1 } | null = null,
    least = within;
  for (const way of ids) {
    const { at, rank } = ways[way];
    if (rank < 0) continue;
    for (let k = 2, run = 0; k < at.length; k += 2) {
      const ux = at[k] - at[k - 2],
        uy = at[k + 1] - at[k - 1],
        l = Math.hypot(ux, uy) || 1,
        t = Math.max(0, Math.min(1, ((x - at[k - 2]) * ux + (y - at[k - 1]) * uy) / l / l)),
        ex = x - at[k - 2] - ux * t,
        ey = y - at[k - 1] - uy * t,
        far = Math.hypot(ex, ey);
      if (far < least) {
        least = far;
        best = { way, run: run + l * t, left: ey * ux - ex * uy > 0 ? 1 : -1 };
      }
      run += l;
    }
  }
  return best;
};
const SHARP = -0.75,
  WRONG = 25,
  STEP = 20;
/** The streets that lead to a place, and how far along the first of them one starts: at least `from` metres away and where `starts` allows it. Nobody turns round on the way. */
export const leads = (
  ways: readonly Road[],
  arms: ReadonlyMap<number, readonly number[]>,
  goal: { way: number; run: number; left: 1 | -1 },
  { from, to }: { from: number; to: number },
  starts: (leg: Leg, along: number) => boolean,
): { route: Leg[]; along: number } | null => {
  interface Node {
    leg: Leg;
    far: number;
    cost: number;
    next: Node | null;
  }
  const heading = ([way, forth]: Leg, ends: boolean): [number, number] => {
    const { at } = ways[way],
      n = at.length,
      first = ends !== forth,
      [ax, ay, bx, by] = first ? [at[0], at[1], at[2], at[3]] : [at[n - 4], at[n - 3], at[n - 2], at[n - 1]],
      l = (Math.hypot(bx - ax, by - ay) || 1) * (forth ? 1 : -1);
    return [(bx - ax) / l, (by - ay) / l];
  };
  const { lanes, long } = ways[goal.way],
    open: Node[] = [],
    seen = new Set<number>();
  if (lanes[0])
    open.push({ leg: [goal.way, true], far: goal.run, cost: goal.run + (goal.left > 0 ? WRONG : 0), next: null });
  if (lanes[1])
    open.push({
      leg: [goal.way, false],
      far: long - goal.run,
      cost: long - goal.run + (goal.left < 0 ? WRONG : 0),
      next: null,
    });
  while (open.length) {
    const k = open.reduce((low, n, i) => (n.cost < open[low].cost ? i : low), 0),
      [now] = open.splice(k, 1),
      { leg, far, cost } = now,
      [way, forth] = leg,
      key = way * 2 + Number(forth);
    if (seen.has(key)) continue;
    seen.add(key);
    for (let along = far - from; along >= 0 && far - along <= to; along -= STEP) {
      if (along > ways[way].long) continue;
      if (starts(leg, along)) {
        const route: Leg[] = [];
        for (let n: Node | null = now; n; n = n.next) route.push(n.leg);
        return { route, along };
      }
    }
    if (far > to) continue;
    const node = ways[way].ends[forth ? 0 : 1],
      [hx, hy] = heading(leg, false);
    for (const o of arms.get(node) ?? [])
      for (const on of [true, false]) {
        const w = ways[o];
        if (
          o === way ||
          w.rank < 0 ||
          !w.lanes[on ? 0 : 1] ||
          w.ends[on ? 1 : 0] !== node ||
          seen.has(o * 2 + Number(on))
        )
          continue;
        const [ex, ey] = heading([o, on], true);
        if (ex * hx + ey * hy > SHARP) open.push({ leg: [o, on], far: far + w.long, cost: cost + w.long, next: now });
      }
  }
  return null;
};
const LIES = 0.9,
  BESIDE = 0.72,
  APART = 0.42;
/** Where a helper works and what he looks at: on both sides of whoever lies there, or before a fire on the side where the truck stands, `room` metres from it. */
export const placeOf = (
  { x, y, face, room }: Spot & { face: number; room: number },
  sort: Sort,
  from: Spot,
  k: number,
): { at: Spot; sees: Spot } => {
  if (sort === "hurt") {
    const sees = { x: x - Math.cos(face) * LIES, y: y - Math.sin(face) * LIES },
      side = k % 2 ? -1 : 1;
    return { at: { x: sees.x - Math.sin(face) * BESIDE * side, y: sees.y + Math.cos(face) * BESIDE * side }, sees };
  }
  const way = Math.atan2(from.y - y, from.x - x) + (k % 2 ? -APART : APART);
  return { at: { x: x + Math.cos(way) * room, y: y + Math.sin(way) * room }, sees: { x, y } };
};
/** Half of them can walk again; the others go along in the ambulance. */
export const walksOff = (own: number): boolean => (own * 0.7548776662) % 1 < 0.5;
