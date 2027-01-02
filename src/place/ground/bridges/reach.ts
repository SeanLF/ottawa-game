type Spot = readonly [number, number, ...number[]];
type Spans =
  | { box: Float64Array }
  | {
      rings: readonly (readonly Spot[])[];
    };
export const away = (span: Spans, x: number, y: number): number => {
  if ("box" in span) {
    const [a, b, c, d] = span.box;
    return Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d));
  }
  const rim = span.rings[0];
  const gap = (axis: 0 | 1, at: number): number => {
    const all = rim.map((p) => p[axis]);
    return Math.max(Math.min(...all) - at, 0, at - Math.max(...all));
  };
  return Math.hypot(gap(0, x), gap(1, y));
};
export const parted = <D extends Spans>(decks: readonly D[], x: number, y: number, reach: number): [D[], D[]] => {
  const near: D[] = [],
    rest: D[] = [];
  for (const d of decks) (away(d, x, y) <= reach ? near : rest).push(d);
  return [near, rest];
};
