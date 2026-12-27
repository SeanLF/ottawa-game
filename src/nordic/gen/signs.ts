import type { Lettering, SignKind } from "./js/names.js";

type Shape = "fascia" | "notice" | "square" | "round" | "flag";
type Art = { text: string; line: string; letters: Lettering; kind: SignKind; ground: string; ink: string };
export type Board = Art & {
  shape: Shape;
  side: number;
  u: number;
  y: number;
  width: number;
  height: number;
};
export type Hung = Board & { uv: readonly [number, number, number, number] };
