import type { Slot } from "./material-slots.ts";
import { WHITE } from "./material-slots.ts";
import type { Mesh, Point, Spot } from "./mesh-writer.ts";
import { KIT } from "./mesh-writer.ts";

export type Rect = { u: Spot; y: Spot };
type Rails = { side: number; top: number; bottom: number };
const ROOM = 1.2;
export function ring(mesh: Mesh, slot: Slot, { u, y }: Rect, { side, top, bottom }: Rails, out: Spot, faces = "") {
  const [u0, u1] = u;
  const [y0, y1] = y;
  const [back, front] = out;
  const [i0, i1, j0, j1] = [u0 + side, u1 - side, y0 + bottom, y1 - top];
  const put = mesh.quad.bind(mesh, slot, WHITE, KIT);
  put([u0, y0, front], [u1, y0, front], [i1, j0, front], [i0, j0, front]);
  put([u1, y0, front], [u1, y1, front], [i1, j1, front], [i1, j0, front]);
  put([u1, y1, front], [u0, y1, front], [i0, j1, front], [i1, j1, front]);
  put([u0, y1, front], [u0, y0, front], [i0, j0, front], [i0, j1, front]);
  put([i0, j0, front], [i0, j0, back], [i0, j1, back], [i0, j1, front]);
  put([i1, j0, back], [i1, j0, front], [i1, j1, front], [i1, j1, back]);
  put([i0, j0, front], [i1, j0, front], [i1, j0, back], [i0, j0, back]);
  put([i0, j1, back], [i1, j1, back], [i1, j1, front], [i0, j1, front]);
  if (faces) mesh.box(slot, WHITE, KIT, u, y, out, faces);
  return { u: [i0, i1], y: [j0, j1] } as const;
}
export function glass(mesh: Mesh, slot: Slot, { u, y }: Rect, out: number) {
  mesh.box(slot, WHITE, KIT, u, y, [out, out], "f");
}
export function bars(mesh: Mesh, slot: Slot, { u, y }: Rect, columns: number, rows: number, wide: number, out: Spot) {
  const [u0, u1] = u;
  const [y0, y1] = y;
  for (let k = 1; k < columns; k++) {
    const at = u0 + ((u1 - u0) * k) / columns;
    mesh.box(slot, WHITE, KIT, [at - wide / 2, at + wide / 2], y, out, "flr");
  }
  for (let k = 1; k < rows; k++) {
    const at = y0 + ((y1 - y0) * k) / rows;
    mesh.box(slot, WHITE, KIT, u, [at - wide / 2, at + wide / 2], out, "ftd");
  }
}
const PAPERED = {
  back: [0.62, 0.55, 0.44],
  side: [0.5, 0.44, 0.35],
  floor: [0.3, 0.2, 0.12],
  top: [0.6, 0.58, 0.54],
} as const;
export function room(mesh: Mesh, { u, y }: Rect, from: number, papered = false) {
  const [u0, u1] = u;
  const [y0, y1] = y;
  const back = -ROOM;
  const put = (part: keyof typeof PAPERED, ...corners: [Point, Point, Point, Point]) =>
    mesh.quad(papered ? "paper" : "room", papered ? PAPERED[part] : WHITE, KIT, ...corners);
  put("back", [u0, y0, back], [u1, y0, back], [u1, y1, back], [u0, y1, back]);
  put("side", [u0, y0, from], [u0, y0, back], [u0, y1, back], [u0, y1, from]);
  put("side", [u1, y0, back], [u1, y0, from], [u1, y1, from], [u1, y1, back]);
  put("floor", [u0, y0, from], [u1, y0, from], [u1, y0, back], [u0, y0, back]);
  put("top", [u0, y1, back], [u1, y1, back], [u1, y1, from], [u0, y1, from]);
}
export function panel(mesh: Mesh, slot: Slot, rect: Rect, out: number) {
  ring(mesh, slot, rect, { side: 0.025, top: 0.025, bottom: 0.025 }, [out, out + 0.014], "lrtd");
}
export const split = (size: number, pitch: number) => Math.max(1, Math.round(size / pitch));
