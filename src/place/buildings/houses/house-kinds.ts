import { chance } from "../../../base/core/hash-noise.ts";
import type { Spot } from "./footprint-sides.ts";
import type { Face, Kind, Kinds, Row } from "./house-schema.ts";

export interface Plot {
  at: Spot;
  top: number;
  wide: number;
  corners: number;
  seed: number;
}
export const mixAt = ({ places, else: other }: Pick<Kinds, "places" | "else">, [x, y]: Spot): string =>
  places.find(({ at, reach }) => Math.hypot(at[0] - x, at[1] - y) < reach)?.mix ?? other;
export const kindFor = (all: Kinds, { at, top, wide, corners, seed }: Plot): Kind | null => {
  const mix = mixAt(all, at),
    fit = all.kinds.filter(
      (k) =>
        k.share[mix] &&
        top >= k.top[0] &&
        top < k.top[1] &&
        wide >= k.wide[0] &&
        wide < k.wide[1] &&
        corners <= k.corners,
    );
  let left = chance(seed, 21) * fit.reduce((n, k) => n + k.share[mix], 0);
  return fit.find((k) => (left -= k.share[mix]) < 0) ?? null;
};
export const painted = (k: Kind, seed: number, shapes: Kinds["gables"]): { face: Face; roof: Row["roof"] } => {
  const one = (list: readonly string[], salt: number) => list[Math.floor(chance(seed, salt) * list.length)],
    cover = one(k.roofs, 23),
    { gables, ...roof } = k.roof,
    form = gables && shapes[gables.shape];
  return {
    face: {
      ...k.face,
      wall: { ...k.face.wall, tone: one(k.walls, 22) },
      porch: k.face.porch && { ...k.face.porch, roof: cover, tone: k.porches ? one(k.porches, 24) : k.face.porch.tone },
    },
    roof: { ...roof, tone: cover, gables: form && { ...form, at: gables.at, wide: gables.wide } },
  };
};
const STOREY = 2.85,
  LOWEST = 1.3,
  OVER = 1.25;
export const risen = (free: number, tall: number, least: number): { storeys: number; roofed: number } => {
  const storeys = Math.max(free > STOREY ? least : 0, Math.floor((free - tall) / STOREY + 0.4));
  return { storeys, roofed: tall && Math.min(tall * OVER, Math.max(LOWEST, free - storeys * STOREY)) };
};
