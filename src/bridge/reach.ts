type Spot = readonly [number, number, ...number[]];
interface Spans {
  rings: readonly (readonly Spot[])[];
}
export const away = ({ rings: [rim] }: Spans, x: number, y: number): number => {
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
