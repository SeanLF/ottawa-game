import type { Section } from "./coach";
import { BACK, CAB, DEEP, FLOOR, seatsOf, TOP } from "./seats.ts";

export type Paint = readonly [number, number, number];
export interface Block {
  from: [x: number, y: number, z: number];
  to: [x: number, y: number, z: number];
  paint: Paint /** How far it leans back for each metre above the seat. */;
  leans?: number;
}
/** From inside, a bus is hollow: its windows show a painted room to the street only. These are the walls, the seats and the cab as that painting has them. */
export const INSIDE = 1.2,
  SILL = 1.1,
  HEAD = 2.36,
  LID = 2.62;
export const NOSE = 0.35,
  JOINT = 0.4;
const WALL = 0.04,
  PANE = 1.42,
  POST = 0.06,
  GATE = 0.64,
  FRAME = 0.045,
  WHEEL = 0.52,
  LEAN = 0.14,
  THICK = 0.12;
const GREY: Paint = [0.36, 0.37, 0.38],
  DARK: Paint = [0.075, 0.08, 0.09],
  PALE: Paint = [0.46, 0.46, 0.46],
  LAMP: Paint = [1.5, 1.42, 1.28],
  STEEL: Paint = [0.2, 0.21, 0.22],
  SEAT: Paint = [0.05, 0.09, 0.17],
  HEADREST: Paint = [0.03, 0.05, 0.1],
  BLACK: Paint = [0.045, 0.047, 0.052],
  END: Paint = [0.24, 0.25, 0.26];
export interface Ends {
  /** The driver sits here. */ nose: boolean /** It ends in a wall, and not in a way through to the next part. */;
  last: boolean /** Doors on the left too. */;
  both: boolean /** How high the wheels come. */;
  wheels: number;
}
export const lining = (
  section: Pick<Section, "room" | "doors" | "axles">,
  { nose, last, both, wheels }: Ends,
): {
  room: Block[] /** The doors on the right and on the left while they are shut. */;
  right: Block[];
  left: Block[];
} => {
  const {
      room: [ahead, behind],
      doors,
      axles,
    } = section,
    room: Block[] = [],
    right: Block[] = [],
    left: Block[] = [],
    front = ahead + NOSE,
    back = last ? behind : behind - JOINT;
  const block = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    paint: Paint,
    leans?: number,
    to = room,
  ): void => {
    if (x1 > x0 && y1 > y0 && z1 > z0) to.push({ from: [x0, y0, z0], to: [x1, y1, z1], paint, leans });
  };
  block(-INSIDE, INSIDE, FLOOR - WALL, FLOOR, back, front, DARK);
  block(-INSIDE, INSIDE, LID, LID + WALL, back, front, PALE);
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -INSIDE - WALL : INSIDE,
      x1 = x0 + WALL,
      gates = side < 0 || both ? [...doors].sort((a, b) => a - b) : [];
    block(side < 0 ? -0.72 : 0.5, side < 0 ? -0.5 : 0.72, LID - 0.012, LID, behind + 0.2, front - 0.6, LAMP);
    block(x0, x1, HEAD, LID, back, front, GREY);
    let from = back;
    for (const d of [...gates, Infinity]) {
      block(x0, x1, FLOOR, SILL, from, Math.min(front, d - GATE), GREY);
      from = d + GATE;
    }
    for (let n = Math.ceil(back / PANE - 0.5); (n + 0.5) * PANE < front; n += 1) {
      const z = (n + 0.5) * PANE;
      if (gates.every((d) => Math.abs(z - d) > GATE + POST)) block(x0, x1, SILL, HEAD, z - POST, z + POST, GREY);
    }
    for (const d of gates) {
      for (const z of [d - GATE, d + GATE]) block(x0, x1, FLOOR, HEAD, z - FRAME, z + FRAME, STEEL);
      block(x0, x1, FLOOR, FLOOR + 0.14, d - GATE, d + GATE, STEEL, undefined, side < 0 ? right : left);
      block(x0, x1, HEAD - 0.1, HEAD, d - GATE, d + GATE, STEEL, undefined, side < 0 ? right : left);
      block(x0, x1, FLOOR, HEAD, d - FRAME, d + FRAME, STEEL, undefined, side < 0 ? right : left);
    }
    for (const z of axles)
      if (z - WHEEL < front && z + WHEEL > back)
        block(
          side < 0 ? -INSIDE : 0.9,
          side < 0 ? -0.9 : INSIDE,
          FLOOR,
          wheels,
          z - WHEEL,
          Math.min(front, z + WHEEL),
          END,
        );
    if (!last) block(side < 0 ? -INSIDE : 0.62, side < 0 ? -0.62 : INSIDE, FLOOR, LID, back, behind, DARK);
  }
  if (last) block(-INSIDE, INSIDE, FLOOR, LID, behind - WALL, behind, END);
  for (const { x, z } of seatsOf(section, nose)) {
    const x0 = x - 0.215,
      x1 = x + 0.215,
      hind = z - DEEP / 2;
    block(x0, x1, TOP - 0.1, TOP, hind, z + DEEP / 2, SEAT);
    block(x - 0.05, x + 0.05, FLOOR, TOP - 0.1, z - 0.05, z + 0.05, STEEL);
    block(x0, x1, TOP - 0.1, BACK - THICK, hind - THICK, hind, SEAT, LEAN);
    block(x0, x1, BACK - THICK, BACK, hind - THICK, hind, HEADREST, LEAN);
  }
  if (nose) {
    const { x, y, z, wall } = CAB;
    block(0.22, INSIDE, FLOOR, 1.52, wall - 0.03, wall, [0.13, 0.135, 0.14]);
    block(-INSIDE, INSIDE, FLOOR, 1.08, 2.13, Math.max(front, 2.2), BLACK);
    block(-INSIDE, INSIDE, HEAD, LID, front - 0.1, front, GREY);
    for (const side of [-1, 1])
      block(
        side < 0 ? -INSIDE : INSIDE - 0.08,
        side < 0 ? -INSIDE + 0.08 : INSIDE,
        1.08,
        HEAD,
        front - 0.08,
        front,
        STEEL,
      );
    block(x - 0.23, x + 0.23, y - 0.1, y, z - 0.21, z + 0.21, BLACK);
    block(x - 0.05, x + 0.05, FLOOR, y - 0.1, z - 0.05, z + 0.05, BLACK);
    block(x - 0.21, x + 0.21, y - 0.1, 1.6, z - 0.21 - 0.08, z - 0.21, BLACK, LEAN);
    block(x - 0.125, x + 0.125, 1.64, 1.84, z - 0.21 - 0.08, z - 0.21, BLACK, LEAN);
  }
  return { room, right, left };
};
