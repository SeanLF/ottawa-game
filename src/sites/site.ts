import type { Point, Rings } from "./rules.ts";

export interface Site {
  kind: string;
  at: Point;
  roofs: { own: number; ring: Point[] }[];
  shop: Point[] | null;
  buildings: Point[][];
  paved: Rings[];
}
export interface Stand {
  at: Point;
  face: number;
  city: 0 | 1 | 2;
  see: number;
  near: number;
  parts: [shape: string, out?: number, side?: number, up?: number][];
  solid: [out: number, side: number, r: number][];
  words?: string;
  glow?: [out: number, reach: number, power: number, colour: string];
}
