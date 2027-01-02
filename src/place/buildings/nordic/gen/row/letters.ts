import type { Frame, Mesh, Point, Stuff } from "../mesh.ts";
import type { Colour } from "../slots.ts";
import type { Lettering } from "./table.ts";

type Text = {
  slot: Stuff;
  tint: Colour;
  text: string;
  letters: Lettering;
  at: Point;
  high: number;
  room: number;
  raised?: number;
  bend?: number;
};
export const write = (_mesh: Mesh, _frame: Frame, _text: Text): { wide: number; tall: number } => ({
  wide: 0,
  tall: 0,
});
