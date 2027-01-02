import { type Loop, loopOf, type Point, pointOn } from "./loop-paths.ts";
import places from "./places.json" with { type: "json" };
import rows from "./pool-layouts.json" with { type: "json" };

export interface Pool {
  name: string;
  rink: boolean;
  loop: Loop;
  rim: [wide: number, high: number];
  water: number;
  full: number;
  jets: Point[];
}
export const rimShows = ({ rink, full }: Pick<Pool, "rink" | "full">, snow: number): boolean => !rink || snow < full;
const edge = (at: Point[], x: number, y: number): number =>
  at.reduce((least, [ax, ay], k) => {
    const [bx, by] = at[(k + 1) % at.length],
      ux = bx - ax,
      uy = by - ay,
      t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1)));
    return Math.min(least, Math.hypot(ax + ux * t - x, ay + uy * t - y));
  }, Infinity);
const spine = (loop: Loop, many: number): Point[] => {
  let ends: [Point, Point] = [loop.at[0], loop.at[1]],
    far = 0;
  for (const a of loop.at)
    for (const b of loop.at) {
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d > far) {
        far = d;
        ends = [a, b];
      }
    }
  const [a, b] = ends,
    ux = (b[0] - a[0]) / far,
    uy = (b[1] - a[1]) / far;
  return Array.from({ length: many }, (_, k): Point => {
    const t = (far * (k + 1.5)) / (many + 2),
      across: number[] = [];
    for (let s = 0; s < loop.long; s += 0.1) {
      const [x, y] = pointOn(loop, s),
        dx = x - a[0],
        dy = y - a[1];
      if (Math.abs(dx * ux + dy * uy - t) < 0.1) across.push(dy * ux - dx * uy);
    }
    const mid = (Math.min(...across) + Math.max(...across)) / 2;
    return [a[0] + ux * t - uy * mid, a[1] + uy * t + ux * mid];
  });
};
export const pools: Pool[] = rows.map(({ name, ring, rim, water, full, jets }) => {
  const found = ring.length ? ring : (places.find((p) => p.name === name)?.ring ?? []),
    loop = loopOf(found as Point[]);
  return { name, rink: !ring.length, loop, rim: rim as Pool["rim"], water, full, jets: jets ? spine(loop, jets) : [] };
});
export const mesh = (loop: Loop, level: number, wall: number): [rows: Float32Array, faces: Float32Array] => {
  const { at, mid } = loop,
    inward = [1, 0.92, 0.75, 0.45],
    n = at.length,
    out: number[] = [],
    faces: number[] = [],
    add = (x: number, y: number) => {
      out.push(x, y, level, edge(at, x, y), 3, 0, 200, 200, wall);
    };
  for (const f of inward) for (const [x, y] of at) add(mid[0] + (x - mid[0]) * f, mid[1] + (y - mid[1]) * f);
  add(mid[0], mid[1]);
  for (let r = 0; r < inward.length; r += 1)
    for (let k = 0; k < n; k += 1) {
      const a = r * n + k,
        b = r * n + ((k + 1) % n);
      if (r === inward.length - 1) faces.push(a, b, inward.length * n);
      else faces.push(a, b, b + n, a, b + n, a + n);
    }
  return [new Float32Array(out), new Float32Array(faces)];
};
const boxes = pools.map(({ loop: { at } }) => {
  const xs = at.map((p) => p[0]),
    ys = at.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
});
export const inPool = (x: number, y: number): boolean =>
  pools.some(({ loop: { at } }, k) => {
    const [ax, ay, bx, by] = boxes[k];
    if (x < ax || x > bx || y < ay || y > by) return false;
    let on = false;
    at.forEach(([px, py], n) => {
      const [qx, qy] = at[(n + 1) % at.length];
      if (py > y !== qy > y && x < ((qx - px) * (y - py)) / (qy - py) + px) on = !on;
    });
    return on;
  });
