import type { Layout } from "./js/facade.js";
import { fasciasOf } from "./js/facade.js";
import { paintOf } from "./js/looks.js";
import { chance } from "./js/lots.js";
import type { RiserKind } from "./shop-pieces.ts";
import type { DOORS } from "./street-doors.ts";

export type Awning = { shade: string; striped: boolean };
export type ShopLook = { paint: string; riser: RiserKind; style: number; pitch: number; awning: Awning | null };
export type UnitLook = {
  door: (typeof DOORS)[number];
  lamp: boolean;
  glow: number;
  back?: number;
  mend: { off: number; roll: number } | null;
  awning: Awning | null;
  lit: boolean;
};
const SHADES = ["#8a3a2a", "#3f5d46", "#b07a33", "#2f4a5e", "#a5502f"];
const RISERS: RiserKind[] = ["panel", "panel", "panel", "stone", "tile"];
const awningOf = (roll: (salt: number) => number): Awning => ({
  shade: SHADES[Math.floor(roll(505) * SHADES.length)],
  striped: roll(506) < 0.5,
});
export function shopLooks(b: Layout): ShopLook[] {
  const last = Math.max(0, ...fasciasOf(b).map(({ rank }) => rank));
  return Array.from({ length: last + 1 }, (_, rank) => {
    const roll = (salt: number) => chance(b.seed, salt + rank * 17);
    return {
      paint: paintOf(b, rank),
      riser: RISERS[Math.floor(roll(501) * RISERS.length)],
      style: Math.floor(roll(502) * 3),
      pitch: 1.1 + roll(503) * 0.8,
      awning: b.shop.awning && roll(504) > 0.25 ? awningOf(roll) : null,
    };
  });
}
