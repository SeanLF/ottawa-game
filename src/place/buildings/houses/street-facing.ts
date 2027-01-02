import type { Kerb } from "../../ground/roads/road-network.ts";
import { outlines, type Side, shutBy } from "./footprint-sides.ts";
import type { Lot, Site } from "./house-lots.ts";

type Solid = (x: number, y: number) => boolean;
export type Near = (x: number, y: number) => Kerb | null;
const streetAt = ({ a, b }: Side, near: Near, solid: Solid): number | null => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    nx = (b[1] - a[1]) / l,
    ny = -(b[0] - a[0]) / l,
    x = (a[0] + b[0]) / 2,
    y = (a[1] + b[1]) / 2;
  for (let d = 1.5; d < 26; d += 3) {
    if (solid(x + nx * d, y + ny * d)) return null;
    if ((near(x + nx * d, y + ny * d)?.off ?? 99) < 1) return d;
  }
  return null;
};
export const siteFrom = (
  lot: Lot,
  house: number,
  { whole, feet }: { whole: Float32Array; feet: Float32Array | null },
  near: Near | null,
  solid: Solid,
): Site | null => {
  const rings = outlines(whole, feet, house);
  return rings.length
    ? {
        ...lot,
        rings,
        shut: rings.map((r) => r.sides.map((s) => shutBy(s, solid))),
        street: rings[0].sides.map((s) => near && streetAt(s, near, solid)),
        seed: (Math.abs(lot.own * 0.61803) % 1) * 97,
      }
    : null;
};
