import { at, type Moment, open, type Path, type Timetable, type Trip } from "../transit/timetable.ts";
import type { Net } from "../road/roads.ts";
import { paced, type Spot } from "./street.ts";
import tram from "./tram.json" with { type: "json" };
import rules from "./trams.json" with { type: "json" };

export type Rule = (typeof rules)["electric" | "horse"];
/** One car of a line. It goes there and back all day, and every round is a trip of its own that begins where the last one ended. */
export interface Car {
  line: number;
  path: Path;
  trips: Trip[];
  first: number;
  lap: number;
  seed: number /** How far along its way it goes back. */;
  turns: number;
}
export interface Lines {
  book: Timetable;
  cars: Car[];
}
/** A bridge begins this many points before its street is marked as one. */
const ABUT = 10,
  STEP = 1.5,
  /** How far a halt may be moved, as a share of the way to the next one. */ SHIFTS = 0.42,
  /** How far the end of a line may be drawn back, and how much room is left before a junction. */ DRAWS = 75,
  SPACE = 1.5,
  HOUR = 3600,
  soft = (t: number): number => {
    const s = Math.min(1, Math.max(0, t));
    return s * s * (3 - 2 * s);
  };
/** What stands in the street when it halts: metres before and behind its point, and where it may not stand. */
export interface Standing {
  front: number;
  rear: number;
  meets: (x: number, y: number) => boolean;
}
const ANYWHERE: Standing = { front: 0, rear: 0, meets: () => false };
/** How many points are left out at an end of a line, so that a tram that rests there stands in no junction. */
const cutOf = (marks: readonly { x: number; y: number }[], ends: number, { front, rear, meets }: Standing): number => {
  const least = Math.ceil(ends / STEP),
    half = Math.ceil((Math.max(front, -rear) + SPACE) / STEP);
  for (let k = least; k < Math.min(least + DRAWS / STEP, marks.length / 3); k += 1)
    if (!marks.slice(Math.max(0, k - half), k + half + 1).some(({ x, y }) => meets(x, y))) return k;
  return least;
};
/** The way of a car: out on the track to its right, back on the other. It leaves each end on the track it came on and crosses over at once. `far` are the metres along it, `turns` the number of the point where it goes back. */
export const loopOf = (
  line: readonly Spot[],
  { ends, cross }: Pick<Rule, "ends" | "cross"> = rules.electric,
  apart = tram.apart,
  body: Standing = ANYWHERE,
): { at: Spot[]; far: number[]; turns: number } => {
  const marks = paced(line, STEP),
    kept = marks.slice(cutOf(marks, ends, body), marks.length - cutOf([...marks].reverse(), ends, body)),
    last = kept.length - 1,
    side = (k: number): number => apart * (2 * soft((k * STEP) / cross) - 1);
  const there = kept.map(({ x, y, dx, dy }, k): Spot => [x + dy * side(k), y - dx * side(k)]),
    back = kept.map((_, k): Spot => {
      const { x, y, dx, dy } = kept[last - k];
      return [x - dy * side(k), y + dx * side(k)];
    }),
    all = [...there, ...back.slice(1)],
    far = [0];
  for (let k = 1; k < all.length; k += 1)
    far.push(far[k - 1] + Math.hypot(all[k][0] - all[k - 1][0], all[k][1] - all[k - 1][1]));
  return { at: all, far, turns: last };
};
/** Where it halts, as points of its way: both ends, and evenly between them, each at the nearest place that is `free`, for a tram that stands in a junction holds up everybody who wants to cross. */
export const haltsOf = (
  { far, turns }: Pick<ReturnType<typeof loopOf>, "far" | "turns">,
  apart = rules.electric.stops,
  free: (k: number) => boolean = () => true,
): number[] => {
  const leg = (from: number, to: number): number[] => {
    const n = Math.max(1, Math.round((far[to] - far[from]) / apart));
    return Array.from({ length: n }, (_, k) => {
      const want = far[from] + ((far[to] - far[from]) * k) / n;
      let best = from,
        open = -1;
      for (let q = from; q <= to; q += 1) {
        const off = Math.abs(far[q] - want);
        if (off < Math.abs(far[best] - want)) best = q;
        if (k && off < apart * SHIFTS && off < (open < 0 ? Infinity : Math.abs(far[open] - want)) && free(q)) open = q;
      }
      return open < 0 ? best : open;
    });
  };
  return [...leg(0, turns), ...leg(turns, far.length - 1), far.length - 1];
};
/** Whether the street that runs this way at a place stands on a bridge. A road that only crosses above does not count. */
export const raised = (ways: readonly (readonly number[])[], reach = 12, cell = 64) => {
  const cells = new Map<string, number[][]>(),
    of = (v: number): number => Math.floor(v / cell);
  for (const [, , , , , , , up, , ...at] of ways)
    for (let k = 0; k + 3 < at.length; k += 2) {
      const [ax, ay, bx, by] = at.slice(k, k + 4),
        span = [ax, ay, bx, by, up];
      for (let i = of(Math.min(ax, bx) - reach); i <= of(Math.max(ax, bx) + reach); i += 1)
        for (let j = of(Math.min(ay, by) - reach); j <= of(Math.max(ay, by) + reach); j += 1) {
          const key = `${i},${j}`,
            there = cells.get(key);
          if (there) there.push(span);
          else cells.set(key, [span]);
        }
    }
  return (x: number, y: number, dx: number, dy: number): boolean => {
    let best = reach,
      on = false;
    for (const [ax, ay, bx, by, up] of cells.get(`${of(x)},${of(y)}`) ?? []) {
      const ex = bx - ax,
        ey = by - ay,
        l = Math.hypot(ex, ey) || 1,
        t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (l * l))),
        far = Math.hypot(ax + ex * t - x, ay + ey * t - y);
      if (far < best && Math.abs(ex * dx + ey * dy) > l * 0.8) {
        best = far;
        on = up === 1;
      }
    }
    return on;
  };
};
/** Whether a place lies where streets meet: round the ends of three or more, and in the whole of the large crossings, which are known by the lights they have today. */
export const meeting = ({ ways, trim, lights }: Pick<Net, "ways" | "trim" | "lights">, cell = 64) => {
  const arms = new Map<number, [x: number, y: number, many: number]>(),
    cells = new Map<string, [x: number, y: number, r: number][]>();
  const put = (x: number, y: number, r: number): void => {
    for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i += 1)
      for (let j = Math.floor((y - r) / cell); j <= Math.floor((y + r) / cell); j += 1) {
        const key = `${i},${j}`,
          had = cells.get(key);
        if (had) had.push([x, y, r]);
        else cells.set(key, [[x, y, r]]);
      }
  };
  for (const [a, b, , , , , rank, , , ...at] of ways)
    if (rank >= 0)
      for (const [n, x, y] of [
        [a, at[0], at[1]],
        [b, at[at.length - 2], at[at.length - 1]],
      ])
        arms.set(n, [x, y, (arms.get(n)?.[2] ?? 0) + 1]);
  for (const [n, [x, y, many]] of arms) if (many > 2 && trim[n] > 0) put(x, y, trim[n]);
  for (const [x, y, r] of lights) put(x, y, r);
  return (x: number, y: number): boolean =>
    (cells.get(`${Math.floor(x / cell)},${Math.floor(y / cell)}`) ?? []).some(
      ([u, v, r]) => Math.hypot(u - x, v - y) < r,
    );
};
export const linesOf = (
  list: readonly { name: string; line: readonly Spot[] }[],
  over: ReturnType<typeof raised> = () => false,
  rule: Rule = rules.electric,
  body: Standing = ANYWHERE,
): Lines => {
  const { cruise } = rule.how.stand,
    { ramp } = rule.how.ride,
    [opens, shuts] = rule.hours,
    stops: Timetable["stops"] = [],
    runs: number[][] = [],
    trips: number[][] = [],
    shares: { line: number; first: number; lap: number; seed: number; turns: number; rows: number[] }[] = [];
  const paths = list.map(({ name, line }, l) => {
    const loop = loopOf(line, rule, tram.apart, body),
      free = (k: number): boolean => {
        for (let q = Math.floor((body.rear - SPACE) / STEP); q <= Math.ceil((body.front + SPACE) / STEP); q += 1) {
          const p = loop.at[k + q];
          if (p && body.meets(p[0], p[1])) return false;
        }
        return true;
      },
      halts = haltsOf(loop, rule.stops, free),
      run = [l, l, 0],
      gaps: number[] = [];
    halts.forEach((k, q) => {
      const again = q === halts.length - 1 ? stops.length - q : stops.length;
      if (again === stops.length) stops.push([loop.at[k][0], loop.at[k][1], name, ""]);
      run.push(again, q ? (loop.far[k] - loop.far[halts[q - 1]]) * 10 : 0);
      if (q)
        gaps.push(
          (loop.far[k] - loop.far[halts[q - 1]]) / cruise +
            cruise / ramp +
            (halts[q - 1] === 0 || halts[q - 1] === loop.turns ? rule.rest : rule.halt),
        );
    });
    runs.push(run);
    const lap = gaps.reduce((a, g) => a + g, 0),
      many = Math.max(1, Math.round(lap / rule.every));
    for (let n = 0; n < many; n += 1) {
      const first = opens * HOUR + (n / many) * lap,
        rows: number[] = [];
      for (let m = 0; first + m * lap < shuts * HOUR; m += 1) {
        rows.push(trips.length);
        trips.push([l, 0, l * 10000 + n * 200 + m, first + m * lap, ...gaps]);
      }
      shares.push({ line: l, first, lap, seed: ((l * 7 + n) * 0.61803) % 1, turns: loop.far[loop.turns], rows });
    }
    const up = loop.at.flatMap(([x, y], k) => {
      const [bx, by] = loop.at[Math.min(k + 1, loop.at.length - 1)],
        [ax, ay] = loop.at[Math.max(0, k - 1)],
        l = Math.hypot(bx - ax, by - ay) || 1;
      return over(x, y, (bx - ax) / l, (by - ay) / l) ? [Math.max(0, k - ABUT), k + ABUT + 1] : [];
    });
    return {
      at: loop.at.flatMap(([x, y], k) =>
        k ? [(x - loop.at[k - 1][0]) * 10, (y - loop.at[k - 1][1]) * 10] : [x * 10, y * 10],
      ),
      up,
      under: [],
    };
  });
  const book = open({ routes: list.map(({ name }) => name), signs: [""], stops, paths, runs, trips }, rule.how);
  return {
    book,
    cars: shares.map(({ line, first, lap, seed, turns, rows }) => ({
      line,
      first,
      lap,
      seed,
      turns,
      path: book.path(line),
      trips: rows.map((k) => book.trips[k]),
    })),
  };
};
/** The round that a car is on at that second, or nothing by night. */
export const roundOf = ({ trips, first, lap }: Pick<Car, "trips" | "first" | "lap">, own: number): Trip | null =>
  trips[Math.floor((own - first) / lap)] ?? null;
export const whereAt = (car: Car, trip: Trip, own: number): Moment => at(trip, car.path, own);
