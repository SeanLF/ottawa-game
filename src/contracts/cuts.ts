import type { Aperture } from "./picture.ts";

export const ROOM = 6;
export const DEPTH = { behind: 2.5, before: 0.25 } as const;
export interface Four {
  x: number;
  y: number;
  z: number;
  w: number;
}
const row = (): Four[] => Array.from({ length: ROOM }, () => ({ x: 0, y: 0, z: 0, w: 0 }));
export const places: readonly Four[] = row();
export const sizes: readonly Four[] = row();
const held = new Map<object, Aperture>();
const settle = (): void => {
  const all = [...held.values()];
  for (let k = 0; k < ROOM; k += 1) {
    const o = all[k];
    Object.assign(places[k], o ? { x: o.at[0], y: o.at[1], z: o.out[0], w: o.out[1] } : { x: 0, y: 0, z: 0, w: 0 });
    Object.assign(sizes[k], o ? { x: o.half, y: o.low, z: o.high, w: 1 } : { x: 0, y: 0, z: 0, w: 0 });
  }
};
export const carve = (whose: object, opening: Aperture): void => {
  if (held.has(whose) || held.size >= ROOM) return;
  held.set(whose, opening);
  settle();
};
export const fill = (whose: object): void => {
  if (held.delete(whose)) settle();
};
