import { type Bulk, bulks } from "../../place/nature/plants/plant-collision.ts";

export interface Bed {
  plot?: { rows: Float32Array; count: number } | null;
}
const SIDE = 4,
  ROOM = 0.75,
  NONE: readonly Bulk[] = [];
export const sorted = (all: Iterable<Bulk>): Map<string, Bulk[]> => {
  const cells = new Map<string, Bulk[]>();
  for (const b of all) {
    const far = b.r + ROOM;
    for (let i = Math.floor((b.x - far) / SIDE); i <= Math.floor((b.x + far) / SIDE); i += 1)
      for (let j = Math.floor((b.y - far) / SIDE); j <= Math.floor((b.y + far) / SIDE); j += 1) {
        const key = `${i},${j}`,
          had = cells.get(key);
        if (had) had.push(b);
        else cells.set(key, [b]);
      }
  }
  return cells;
};
const COVER = 0.45;
export const within = (all: readonly Bulk[], x: number, y: number): boolean =>
  all.some((b) => Math.hypot(b.x - x, b.y - y) < b.r + COVER);
export const bushes = (bedAt: (x: number, y: number) => Bed | null | undefined, dream: () => boolean) => {
  const known = new WeakMap<object, { dream: boolean; cells: Map<string, Bulk[]> }>();
  return (x: number, y: number): readonly Bulk[] => {
    const plot = bedAt(x, y)?.plot,
      now = dream();
    if (!plot) return NONE;
    let own = known.get(plot);
    if (own?.dream !== now) {
      own = { dream: now, cells: sorted(bulks(plot, now)) };
      known.set(plot, own);
    }
    return own.cells.get(`${Math.floor(x / SIDE)},${Math.floor(y / SIDE)}`) ?? NONE;
  };
};
