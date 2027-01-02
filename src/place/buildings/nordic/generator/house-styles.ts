import type { ArchWish } from "./arch-layout.ts";
import type { Change } from "./building-history.ts";
import type { Fittings } from "./fittings.ts";
import type { Fabric, Layout } from "./js/facade.js";
import type { Timber } from "./timber-plan.ts";

export type Gable = "eaves" | "deep" | "flat" | "facing" | "crow" | "curved" | "parapet";
type Showpiece = "oriel" | "turret" | "clock" | "balcony" | "portal";
type Surround = "none" | "band" | "blocks" | "keyed";
type Courses = "none" | "first" | "each";
type Sheet = "seam" | "plates" | "slate";
export type Variant = {
  id: string;
  share: number;
  wall: Layout["walls"]["body"];
  colours: string[];
  trims: string[];
  sashes: string[];
  paints: string[];
  storey: number;
  bay: number;
  window: Layout["window"]["kind"];
  size: [share: number, tall: number];
  gables: Partial<Record<Gable, number>>;
  pitch: number;
  rows: number;
  roofing: Partial<Record<Sheet, string[]>>;
  surround: Surround;
  courses?: Courses;
  shutters: number;
  boxes: number;
  balcony: number;
  stacks: number;
  hoist?: number;
  frame?: boolean;
  jut?: number;
  band?: string;
  pieces: Showpiece[];
};
export type Style = {
  family: string;
  variant: string;
  gable: Gable;
  wall: string;
  trim: string;
  sash: string;
  roof: string;
  roofing: Sheet;
  pitch: number;
  rows: number;
  floors: number;
  ground: number;
  storey: number;
  window: { share: number; tall: number; bars: number };
  surround: Surround;
  courses: Courses;
  shutters: { paint: string; closed: number; missing: number } | null;
  boxes: { bloom: number; level: number; from: number; count: number } | null;
  balcony: boolean;
  anchors: { kind: "x" | "s" | "bar"; level: number } | null;
  stacks: boolean;
  hoist: boolean;
  frame: "cross" | "diamond" | "brace" | null;
  jut: number;
  band: string | null;
  piece: Showpiece | null;
  calm: boolean;
  low?: boolean;
  lean?: number;
  base?: { wall: Layout["walls"]["body"]; colour: string };
  timber?: Timber;
  party?: { slot: "brick_red" | "stucco"; colour: string };
  built: number;
  changes: Change[];
  top?: { wall: Layout["walls"]["top"]; colour: string };
  bricked?: { end: "first" | "last"; level: number };
  boards?: string;
  garden?: boolean;
  arch?: boolean;
  arched?: ArchWish;
};
export type House = Layout & { style?: Style; fittings?: Fittings };
export let FAMILIES: Record<string, Variant[]> = {};
export let FABRICS: Fabric[] = [];
export let STONES = new Set<string>();
export function useStyles(table: { families: unknown; stones: string[] }) {
  FAMILIES = table.families as Record<string, Variant[]>;
  FABRICS = Object.values(FAMILIES)
    .flat()
    .map(
      ({ id, storey, wall, colours, trims, window, bay }): Fabric => ({
        ...{ id, storey, wall, colours, trims, window, bay },
        ...{ trim: trims[0], glass: 0.3, roof: { gable: 1 }, roofing: ["#8f8a80"], wear: 0.3, has: {} },
      }),
    );
  STONES = new Set(table.stones);
}
export const RUBBLE = new Set(["rubble", "quebec-rubble"]);
