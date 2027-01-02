import type { Kind } from "../../../base/design/item-kind.ts";
import type { Point, Rings } from "./rules.ts";

export interface Site {
  kind: string;
  at: Point;
  roofs: { own: number; ring: Point[] }[];
  shop: Point[] | null;
  buildings: Point[][];
  paved: Rings[];
}
export interface Stand extends Pick<Kind, "city" | "see" | "near" | "glow"> {
  at: Point;
  face: number;
  parts: Kind["looks"][number]["parts"];
  words?: string;
}
