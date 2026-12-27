/** The blocks for which the builder has streets and houses, as rectangles from the first to the last block. Beyond them a block would be bare lawn on top of the far city. */
const PARTS = [
  { west: -23, east: 24, south: -24, north: 24 },
  { west: 25, east: 36, south: -4, north: 16 },
] as const;
const within = (v: number, least: number, most: number): number => Math.max(least, Math.min(most, v));
export const nearest = (i: number, j: number): [number, number] =>
  PARTS.map((p): [number, number] => [within(i, p.west, p.east), within(j, p.south, p.north)]).reduce((best, at) =>
    Math.hypot(at[0] - i, at[1] - j) < Math.hypot(best[0] - i, best[1] - j) ? at : best,
  );
/** The same rectangles in metres. */
export const areas = PARTS.map((p) => ({
  west: p.west * 128,
  east: (p.east + 1) * 128,
  south: p.south * 128,
  north: (p.north + 1) * 128,
}));
export const sourced = (i: number, j: number): boolean => {
  const [a, b] = nearest(i, j);
  return a === i && b === j;
};
