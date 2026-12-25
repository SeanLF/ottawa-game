const WEST = -23, EAST = 24, SOUTH = -24, NORTH = 24, within = (v: number, least: number, most: number): number => Math.max(least, Math.min(most, v));
/** The blocks for which the builder has streets and houses. Beyond them a block would be bare lawn on top of the far city. */
export const nearest = (i: number, j: number): [number, number] => [within(i, WEST, EAST), within(j, SOUTH, NORTH)];
/** The same area in metres. */
export const area = { west: WEST * 128, east: (EAST + 1) * 128, south: SOUTH * 128, north: (NORTH + 1) * 128 };
export const sourced = (i: number, j: number): boolean => { const [a, b] = nearest(i, j); return a === i && b === j; };
