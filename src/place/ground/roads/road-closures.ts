import { offSegment } from "../../../base/core/solid-volume.ts";
export type Piece = readonly [half: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number];
export type Shut = (x: number, y: number, z: number) => boolean;
const CELL = 16,
  RISE = 2;
const key = (i: number, j: number): number => (i + 32768) * 65536 + j + 32768;
interface Near {
  half: number;
  az: number;
  bz: number;
  seg: readonly [number, number, number, number];
}
export const shutBy = (pieces: readonly Piece[]): Shut => {
  const near = new Map<number, Near[]>();
  for (const p of pieces) {
    const [half, ax, ay, az, bx, by, bz] = p,
      body: Near = { half, az, bz, seg: [ax, ay, bx, by] },
      x1 = Math.floor((Math.max(ax, bx) + half) / CELL),
      y1 = Math.floor((Math.max(ay, by) + half) / CELL);
    for (let i = Math.floor((Math.min(ax, bx) - half) / CELL); i <= x1; i += 1)
      for (let j = Math.floor((Math.min(ay, by) - half) / CELL); j <= y1; j += 1) {
        const k = key(i, j),
          had = near.get(k);
        if (had) had.push(body);
        else near.set(k, [body]);
      }
  }
  return (x, y, z) =>
    near.get(key(Math.floor(x / CELL), Math.floor(y / CELL)))?.some(({ half, az, bz, seg }) => {
      if (z < Math.min(az, bz) - RISE || z > Math.max(az, bz) + RISE) return false;
      return offSegment(seg, x, y) < half;
    }) ?? false;
};
let test: Shut = () => false,
  now = (): boolean => true;
export const closes = (pieces: readonly Piece[]): void => {
  test = shutBy(pieces);
};
export const during = (f: () => boolean): void => {
  now = f;
};
export const shutAt: Shut = (x, y, z) => now() && test(x, y, z);
