import { inside, type Point } from "../beach/shore.ts";
import { keep } from "../city/cut.ts";

/** The outer ring first, then its holes. In whole centimetres, so that two edges are either the same or not. */
export type Shape = Point[][];
type Edge = [a: Point, b: Point];
interface Step {
  from: number;
  to: number;
  sum: number;
}
const area = (ring: readonly Point[]): number =>
  ring.reduce((sum, [x, y], k) => {
    const [u, v] = ring[(k + 1) % ring.length];
    return sum + (x * v - u * y) / 2;
  }, 0);
export const sizeOf = (shape: Shape): number =>
  shape.reduce((sum, ring, k) => sum + Math.abs(area(ring)) * (k ? -1 : 1), 0);
/** The water lies on the left of every edge: outer rings run against the clock, holes with it. */
const turned = (shape: Shape): Shape =>
  shape.map((ring, k) => (area(ring) > 0 === (k === 0) ? ring : ring.toReversed()));
const edges = (rings: Point[][]): Edge[] =>
  rings
    .flatMap((ring) => ring.map((a, k): Edge => [a, ring[(k + 1) % ring.length]]))
    .filter(([a, b]) => a[0] !== b[0] || a[1] !== b[1]);
const lineOf = ([a, b]: Edge, lines: readonly number[]): string => {
  for (const axis of [0, 1] as const) if (a[axis] === b[axis] && lines.includes(a[axis])) return `${axis} ${a[axis]}`;
  return "";
};
/** The edges on one line, cut at every point that any of them has, and which way the water lies: 0 where it lies on both sides. */
const steps = (some: readonly Edge[], along: 0 | 1): Step[] => {
  const cuts = [...new Set(some.flatMap(([a, b]) => [a[along], b[along]]))].sort((p, q) => p - q);
  return cuts.slice(1).map((to, k) => ({
    from: cuts[k],
    to,
    sum: some.reduce(
      (s, [a, b]) =>
        s +
        (Math.min(a[along], b[along]) <= cuts[k] && Math.max(a[along], b[along]) >= to
          ? Math.sign(b[along] - a[along])
          : 0),
      0,
    ),
  }));
};
/** Makes shapes of rings that run the right way round. An edge with water on both sides is none; on the given lines the two sides may be cut in different places. */
const knit = (rings: Point[][], lines: readonly number[]): Shape[] => {
  const sorted = Map.groupBy(edges(rings), (e) => lineOf(e, lines)),
    free = new Map<string, { edge: Edge; sum: number }>(),
    left = new Map<string, Edge[]>(),
    out: Point[][] = [];
  const put = (a: Point, b: Point): void => {
    const key = a.join(),
      had = left.get(key);
    if (had) had.push([a, b]);
    else left.set(key, [[a, b]]);
  };
  for (const [a, b] of sorted.get("") ?? []) {
    const forth = a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]),
      edge: Edge = forth ? [a, b] : [b, a],
      key = edge.join(),
      had = free.get(key) ?? { edge, sum: 0 };
    had.sum += forth ? 1 : -1;
    free.set(key, had);
  }
  for (const {
    edge: [a, b],
    sum,
  } of free.values())
    if (sum) put(...((sum > 0 ? [a, b] : [b, a]) as Edge));
  for (const [name, some] of sorted) {
    if (!name) continue;
    const [axis, at] = name.split(" ").map(Number),
      spot = (v: number): Point => (axis === 0 ? [at, v] : [v, at]);
    for (const { from, to, sum } of steps(some, axis === 0 ? 1 : 0))
      if (sum) put(...((sum > 0 ? [spot(from), spot(to)] : [spot(to), spot(from)]) as Edge));
  }
  /** Where rings touch in one point, the sharpest turn to the left stays with the same water. */
  const next = ([a, b]: Edge): Edge => {
    const some = left.get(b.join()) ?? [],
      turn = ([, c]: Edge): number =>
        Math.atan2(
          (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]),
          (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]),
        ),
      [best] = some.toSorted((p, q) => turn(q) - turn(p));
    if (!best) throw new Error(`the edge of the water ends at ${b.join()}`);
    some.splice(some.indexOf(best), 1);
    return best;
  };
  for (const some of left.values())
    for (let first = some.pop(); first; first = some.pop()) {
      const ring: Point[] = [first[0]],
        home = first[0].join();
      for (let e = first; e[1].join() !== home; e = next(e)) ring.push(e[1]);
      out.push(ring);
    }
  const shapes = out
    .filter((r) => area(r) > 0)
    .sort((p, q) => area(p) - area(q))
    .map((r): Shape => [r]);
  for (const hole of out.filter((r) => area(r) < 0))
    shapes.find(([r]) => hole.filter(([x, y]) => inside(r, x, y)).length * 2 > hole.length)?.push(hole);
  return shapes;
};
/** Shapes that meet edge to edge become one. */
export const joined = (shapes: readonly Shape[], lines: readonly number[]): Shape[] =>
  knit(shapes.flatMap(turned), lines);
/** What of a shape lies outside the square of half width `from` and inside the one of half width `to`. */
export const beyond = (shape: Shape, from: number, to: number): Shape[] => {
  const strips = [
    [-to, -to, -from, to],
    [from, -to, to, to],
    [-from, -to, from, -from],
    [-from, from, from, to],
  ];
  return knit(
    strips.flatMap(([x0, y0, x1, y1]) =>
      turned(shape)
        .map((ring) =>
          keep(keep(keep(keep(ring, 0, x0, 1), 0, x1, -1), 1, y0, 1), 1, y1, -1).map(
            ([x, y]): Point => [Math.round(x), Math.round(y)],
          ),
        )
        .filter((ring) => ring.length > 2),
    ),
    [-to, -from, from, to],
  );
};
/** Over how many centimetres of the given lines two shapes touch, one on either side. */
export const seam = (one: Shape, two: Shape, lines: readonly number[]): number => {
  const [a, b] = [one, two].map((s) => Map.groupBy(edges(turned(s)), (e) => lineOf(e, lines))),
    long = (some: Edge[], name: string): number =>
      steps(some, name.startsWith("0") ? 1 : 0).reduce((s, k) => s + Math.abs(k.sum) * (k.to - k.from), 0);
  return [...a].reduce((sum, [name, some]) => {
    const others = name ? b.get(name) : undefined;
    return others ? sum + (long(some, name) + long(others, name) - long([...some, ...others], name)) / 2 : sum;
  }, 0);
};
