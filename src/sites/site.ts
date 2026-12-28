import type { Point, Rings } from "./rules.ts";
import type { Kind } from "../design/item-kind.ts";

export interface Site {
  kind: string;
  at: Point;
  roofs: { own: number; ring: Point[] }[];
  shop: Point[] | null;
  buildings: Point[][];
  paved: Rings[];
}
export interface Stand extends Pick<Kind, "city" | "see" | "near" | "solid" | "glow"> {
  at: Point;
  face: number;
  parts: Kind["looks"][number]["parts"];
  words?: string;
}
