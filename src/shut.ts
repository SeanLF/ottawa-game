/** One piece of a road for cars alone: half its width with the shoulder, and its two ends with their heights. */
export type Piece = readonly [half: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number];
export type Shut = (x: number, y: number, z: number) => boolean;
const CELL = 16,
  RISE = 2;
const key = (i: number, j: number): number => (i + 32768) * 65536 + j + 32768;
/** Whether feet at this height stand on a road for cars alone, or on its shoulder. Under its bridge and on a bridge over it the way is free. */
export const shutBy = (pieces: readonly Piece[]): Shut => {
  const near = new Map<number, Piece[]>();
  for (const p of pieces) {
    const [half, ax, ay, , bx, by] = p,
      x1 = Math.floor((Math.max(ax, bx) + half) / CELL),
      y1 = Math.floor((Math.max(ay, by) + half) / CELL);
    for (let i = Math.floor((Math.min(ax, bx) - half) / CELL); i <= x1; i += 1)
      for (let j = Math.floor((Math.min(ay, by) - half) / CELL); j <= y1; j += 1) {
        const k = key(i, j),
          had = near.get(k);
        if (had) had.push(p);
        else near.set(k, [p]);
      }
  }
  return (x, y, z) =>
    near.get(key(Math.floor(x / CELL), Math.floor(y / CELL)))?.some(([half, ax, ay, az, bx, by, bz]) => {
      if (z < Math.min(az, bz) - RISE || z > Math.max(az, bz) + RISE) return false;
      const dx = bx - ax,
        dy = by - ay,
        t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - ax - dx * t, y - ay - dy * t) < half;
    }) ?? false;
};
let test: Shut = () => false,
  now = (): boolean => true;
/** The roads of today come with the streets. */
export const closes = (pieces: readonly Piece[]): void => {
  test = shutBy(pieces);
};
/** Says whether the city is one that has these roads. */
export const during = (f: () => boolean): void => {
  now = f;
};
export const shutAt: Shut = (x, y, z) => now() && test(x, y, z);
