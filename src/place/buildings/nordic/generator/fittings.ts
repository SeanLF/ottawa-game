import type { Sheet } from "./felt-cladding.ts";
import { feltOf } from "./felt-cladding.ts";
import type { House } from "./house-styles.ts";
import type { Opening } from "./js/facade.js";
import { openings } from "./js/facade.js";
import { chance } from "./js/lots.js";
import { loftsOf } from "./ornament.ts";
import { roofOf } from "./roof.ts";
import type { OnRoof } from "./rooftop-plan.ts";
import { onRoofOf } from "./rooftop-plan.ts";
import type { ShopLook } from "./shop-look.ts";
import { shopLooks } from "./shop-look.ts";
import type { Cell, Standing } from "./timber-plan.ts";
import { cellsIn, yardOf } from "./timber-plan.ts";

type Curtain = "drapes" | "net" | "blind";
type Room = { curtain: Curtain | null; cloth: string; size: number; lamp: boolean };
export type Fittings = {
  roof: OnRoof;
  felt: Sheet[];
  shops: ShopLook[];
  downpipe: boolean;
  plants: number[];
  cells: Record<string, Cell>;
  yard: Standing[];
  porch: "pilasters" | "canopy";
  sashes: ("trim" | "dark")[];
  glazed: Record<string, boolean>;
  rooms: Record<string, Room>;
};
const CLOTH = ["#c9bda2", "#8f7d63", "#66757c", "#71785a", "#8f5c46", "#b9b4a8", "#e8e2d4", "#efece4"];
const CURTAINS = [null, "drapes", "drapes", "drapes", "net", "net", "blind"] as const;
const [LAMPS, SEEN_BEHIND, PIPED, PLANTS] = [0.2, 0.25, 0.65, 8];
export const spotOf = (side: number, { u, y }: Pick<Opening, "u" | "y">) => `${side}/${u.toFixed(2)}/${y.toFixed(2)}`;
function roomAt(b: House, side: number, o: Opening): Room {
  const roll = (salt: number) => chance(b.seed + Math.round(o.u * 31 + o.y * 57) + side * 7919, salt);
  const seen = b.sides[side].face === "front" || roll(64) < SEEN_BEHIND;
  return {
    curtain: seen ? CURTAINS[Math.floor(roll(61) * CURTAINS.length)] : null,
    cloth: CLOTH[Math.floor(roll(62) * CLOTH.length)],
    size: Math.floor(roll(63) * 2),
    lamp: roll(65) < LAMPS,
  };
}
export function fittingsOf(b: House): Fittings {
  const roof = roofOf(b);
  const all = b.sides.flatMap((_, side) =>
    [...openings(b, side), ...loftsOf(b, side, roof)].map((o) => ({ side, o, key: spotOf(side, o) })),
  );
  return {
    roof: onRoofOf(b),
    cells: cellsIn(b),
    yard: yardOf(b),
    felt: feltOf(b),
    shops: shopLooks(b),
    downpipe: chance(b.seed, 71) <= PIPED,
    plants: Array.from({ length: PLANTS }, (_, k) => chance(b.seed + k * 7, 912) * 360),
    porch: chance(b.seed, 83) < 0.5 ? "pilasters" : "canopy",
    sashes: b.sides.map((_, side) => (chance(b.seed + side, 27) < 0.55 ? "trim" : "dark")),
    glazed: Object.fromEntries(
      all
        .filter(({ o }) => o.kind === "door")
        .map(({ key, o }) => [key, chance(b.seed + Math.round(o.u * 10), 47) > 0.4]),
    ),
    rooms: Object.fromEntries(
      all
        .filter(({ o }) => o.kind === "window" || o.kind === "attic")
        .map(({ side, o, key }) => [key, roomAt(b, side, o)]),
    ),
  };
}
