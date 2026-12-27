export interface Piste {
  classic: boolean;
  skating: boolean;
  at: [x: number, y: number][];
  box: [number, number, number, number];
}
/** A trail is written as its kind, its first point and then steps, all in tenths of a metre. */
export const unpacked = (rows: readonly (readonly number[])[]): Piste[] =>
  rows.map(([kind, x0, y0, ...steps]) => {
    const at: [number, number][] = [[x0 / 10, y0 / 10]];
    let x = x0,
      y = y0;
    for (let k = 0; k < steps.length; k += 2) {
      x += steps[k];
      y += steps[k + 1];
      at.push([x / 10, y / 10]);
    }
    const xs = at.map((p) => p[0]),
      ys = at.map((p) => p[1]);
    return {
      classic: Boolean(kind & 1),
      skating: Boolean(kind & 2),
      at,
      box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    };
  });
export const near = ({ box: [ax, ay, bx, by] }: Piste, x: number, y: number, reach: number): boolean =>
  x > ax - reach && x < bx + reach && y > ay - reach && y < by + reach;
/** The pieces of a trail within reach, each as a run of points without a gap. */
export const pieces = ({ at }: Piste, x: number, y: number, reach: number): [number, number][][] => {
  const out: [number, number][][] = [];
  let now: [number, number][] = [];
  for (const p of at) {
    if (Math.hypot(p[0] - x, p[1] - y) < reach) now.push(p);
    else if (now.length) {
      if (now.length > 1) out.push(now);
      now = [];
    }
  }
  if (now.length > 1) out.push(now);
  return out;
};
/** The same run with a point at least every `most` metres, so that a ribbon follows the ground between two points of the map. */
export const finer = (run: readonly (readonly [number, number])[], most: number): [number, number][] =>
  run.flatMap(([x, y], k): [number, number][] => {
    if (!k) return [[x, y]];
    const [ox, oy] = run[k - 1],
      n = Math.max(1, Math.ceil(Math.hypot(x - ox, y - oy) / most));
    return Array.from({ length: n }, (_, q) => [ox + ((x - ox) * (q + 1)) / n, oy + ((y - oy) * (q + 1)) / n]);
  });
/** The ribbons on the ground, `half` metres to each side of their line, so that asking whether a place lies on one costs little. */
export const covered = (half: number) => {
  type Place = readonly [number, number];
  const ROOM = 4,
    cells = new Map<number, [Place, Place][]>(),
    key = (i: number, j: number) => (i + 65536) * 131072 + j + 65536,
    cell = (v: number) => Math.floor(v / ROOM);
  return {
    clear: () => {
      cells.clear();
    },
    add: (a: Place, b: Place): void => {
      for (let i = cell(Math.min(a[0], b[0]) - half); i <= cell(Math.max(a[0], b[0]) + half); i += 1)
        for (let j = cell(Math.min(a[1], b[1]) - half); j <= cell(Math.max(a[1], b[1]) + half); j += 1) {
          const k = key(i, j),
            here = cells.get(k);
          if (here) here.push([a, b]);
          else cells.set(k, [[a, b]]);
        }
    },
    has: (x: number, y: number): boolean =>
      (cells.get(key(cell(x), cell(y))) ?? []).some(([[ax, ay], [bx, by]]) => {
        const dx = bx - ax,
          dy = by - ay,
          t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(x - ax - dx * t, y - ay - dy * t) <= half;
      }),
  };
};
/** The direction to the left of the trail at each point, so that a ribbon keeps its width in bends. */
export const sideways = (run: readonly (readonly [number, number])[]): [number, number][] =>
  run.map((_, k) => {
    const [ax, ay] = run[Math.max(0, k - 1)],
      [bx, by] = run[Math.min(run.length - 1, k + 1)],
      long = Math.hypot(bx - ax, by - ay) || 1;
    return [-(by - ay) / long, (bx - ax) / long];
  });
