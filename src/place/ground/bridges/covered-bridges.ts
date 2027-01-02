import row from "./covered-bridges.json" with { type: "json" };

export type Spot = readonly number[];
interface Edge {
  a: Spot;
  b: Spot;
  along: readonly [number, number];
  long: number;
}
export interface Covered {
  glass: number[];
  frame: number[];
  light: number[];
}
const at = ({ a, b, along, long }: Edge, u: number, out: number, up: number): number[] => {
  const t = u / long;
  return [
    a[0] + (b[0] - a[0]) * t - along[1] * out,
    a[2] + (b[2] - a[2]) * t + up,
    -(a[1] + (b[1] - a[1]) * t + along[0] * out),
  ];
};
const sheet = (into: number[], [a, b, c, d]: number[][]): void => {
  into.push(...a, ...b, ...c, ...a, ...c, ...d);
};
const wall = (into: number[], edge: Edge, low: number, high: number): void =>
  sheet(into, [at(edge, 0, 0, low), at(edge, edge.long, 0, low), at(edge, edge.long, 0, high), at(edge, 0, 0, high)]);
const bar = (into: number[], edge: Edge, [u, v]: [number, number], [low, high]: [number, number], half: number) => {
  const ring = (up: number): number[][] => [
      at(edge, u, -half, up),
      at(edge, v, -half, up),
      at(edge, v, half, up),
      at(edge, u, half, up),
    ],
    lower = ring(low),
    upper = ring(high);
  sheet(into, lower);
  sheet(into, upper);
  for (let k = 0; k < 4; k += 1) sheet(into, [lower[k], lower[(k + 1) % 4], upper[(k + 1) % 4], upper[k]]);
};
export const posts = (long: number): number[] => {
  const half = row.post / 2,
    count = Math.max(1, Math.round((long - row.post) / row.every));
  return Array.from({ length: count + 1 }, (_, k) => half + ((long - row.post) * k) / count);
};
const side = (made: Covered, edge: Edge): void => {
  const low = -row.tall + row.sill,
    high = -row.head,
    half = row.post / 2,
    stands = posts(edge.long);
  wall(made.frame, edge, -row.tall, low);
  wall(made.glass, edge, low, high);
  wall(made.frame, edge, high, row.over);
  stands.forEach((u, k) => {
    bar(made.frame, edge, [u - half, u + half], [low, high], half);
    if (!k) return;
    const mid = (stands[k - 1] + u) / 2;
    bar(made.frame, edge, [mid - row.bar / 2, mid + row.bar / 2], [low, high], row.bar / 2);
  });
  bar(made.frame, edge, [0, edge.long], [low + row.rail - row.bar, low + row.rail], row.bar / 2);
};
export const covered = (rings: readonly (readonly Spot[])[], floor: { v: Spot; t: Spot }): Covered => {
  const made: Covered = { glass: [], frame: [], light: [] };
  for (const ring of rings)
    for (let k = 1; k < ring.length; k += 1) {
      const a = ring[k - 1],
        b = ring[k],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (long <= row.post * 2) {
        if (long > 0) wall(made.frame, { a, b, long, along: [1, 0] }, -row.tall, row.over);
        continue;
      }
      side(made, { a, b, long, along: [(b[0] - a[0]) / long, (b[1] - a[1]) / long] });
    }
  const plate = (into: number[], down: number): void => {
    for (const o of floor.t) into.push(floor.v[o * 4], floor.v[o * 4 + 2] - down, -floor.v[o * 4 + 1]);
  };
  plate(made.frame, 0);
  plate(made.frame, row.tall);
  plate(made.light, row.ceiling);
  return made;
};
