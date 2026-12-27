import { BoxGeometry, BufferAttribute, type BufferGeometry, CylinderGeometry, PlaneGeometry } from "three";
import { block, joined, painted, plate } from "./forms.ts";

const DARK = "#23272b",
  SHELL = "#15181a",
  RIM = "#e8e6df",
  BLUE = "#143a7b",
  BUTTON = "#e3a81c",
  RED = 7,
  AMBER = 8,
  GREEN = 9,
  WALKER = 15;
/** How high the middle of a head, of a walk head, of the bicycle head and of the button are. */
export const HEIGHTS = { head: 3, walk: 2.45, bike: 1.5, button: 1 } as const;
const rod = (r: number, high: number, code: string, fine: boolean): BufferGeometry =>
  painted(new CylinderGeometry(r, r, high, fine ? 14 : 6).translate(0, high / 2, 0), code);
const lamp = (r: number, y: number, z: number, code: string, look: number, fine: boolean): BufferGeometry =>
  painted(new CylinderGeometry(r, r, 0.012, fine ? 20 : 8).rotateX(Math.PI / 2).translate(0, y, z), code, look);
const lamps = (r: number, apart: number, y: number, z: number, fine: boolean): BufferGeometry[] =>
  [
    ["#5a1210", RED],
    ["#5a4310", AMBER],
    ["#0f4a30", GREEN],
  ].map(([code, look], k) => lamp(r, y + (1 - k) * apart, z, code as string, look as number, fine));
const hoods = (r: number, apart: number, y: number, z: number): BufferGeometry[] =>
  [1, 0, -1].map((k) => block([r * 2.3, 0.012, 0.07], [0, y + k * apart + r * 1.08, z], SHELL));
const face = (wide: number, high: number, z: number): BufferGeometry => {
  const g = painted(new PlaneGeometry(wide, high), "#050505", WALKER),
    at = g.getAttribute("position");
  g.setAttribute(
    "uv",
    new BufferAttribute(
      Float32Array.from({ length: at.count * 2 }, (_, k) => (k % 2 ? -at.getY(k >> 1) : at.getX(k >> 1))),
      2,
    ),
  );
  return g.translate(0, 0, z);
};
const head = (fine: boolean): BufferGeometry => {
  const low = HEIGHTS.bike - HEIGHTS.head;
  return joined([
    block([0.22, 0.64, 0.14], [0, 0, 0], SHELL),
    ...lamps(0.07, 0.2, 0, 0.074, fine),
    ...(fine ? hoods(0.07, 0.2, 0, 0.1) : []),
    block([0.13, 0.36, 0.1], [0, low, 0], SHELL),
    ...lamps(0.038, 0.11, low, 0.054, fine),
    ...(fine ? hoods(0.038, 0.11, low, 0.075) : []),
  ]);
};
const walk = (fine: boolean): BufferGeometry => {
  const low = HEIGHTS.button - HEIGHTS.walk;
  return joined([
    block([0.24, 0.52, 0.11], [0, 0, 0], SHELL),
    face(0.2, 0.48, 0.057),
    block([0.1, 0.16, 0.08], [0, low, -0.02], BUTTON),
    ...(fine
      ? [lamp(0.026, low - 0.02, 0.026, "#1a1a1a", 0, fine), block([0.05, 0.012, 0.01], [0, low + 0.045, 0.024], SHELL)]
      : []),
  ]);
};
const blade = (): BufferGeometry => {
  const wide = 0.78,
    high = 0.16,
    side = (z: number, turn: number) =>
      plate(wide - 0.03, high - 0.03, BLUE)
        .rotateY(turn)
        .translate(0, 0, z);
  return joined([painted(new BoxGeometry(wide, high, 0.018), RIM), side(0.0105, 0), side(-0.0105, Math.PI)]);
};
export const nordics = {
  nordic_pole: (fine: boolean) => joined([rod(0.055, HEIGHTS.head + 0.34, DARK, fine), rod(0.09, 0.22, DARK, fine)]),
  nordic_head: head,
  nordic_walk: walk,
  nordic_post: (fine: boolean) =>
    joined([rod(0.03, 2.98, DARK, fine), rod(0.042, 0.05, DARK, fine).translate(0, 2.98, 0)]),
  nordic_blade: blade,
};
