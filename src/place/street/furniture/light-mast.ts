import type { BufferGeometry } from "three";
import { join as joined, rod } from "../../../base/drawing/shape.ts";
import { block, FLOOD, GLOW, PAINT, painted } from "./shape-primitives.ts";

const GALV = "#8d9496",
  SHELL = "#5b6265",
  WHITE = "#f4f7ff";

export const light_mast = (fine: boolean): BufferGeometry => {
  const mast = painted(rod(0.075, 0.14, 14.5, { at: [0, 7.25, 0], sides: fine ? 14 : 6 }), GALV),
    base = painted(rod(0.15, 0.24, 0.05, { at: [0, 0.025, 0], sides: fine ? 14 : 6 }), GALV),
    arms = [-0.85, -0.28, 0.28, 0.85].flatMap((x) => [
      block([0.42, 0.3, 0.12], [x, 14.28, 0.08], SHELL, PAINT, [0.7, 0, 0]),
      block([0.36, 0.03, 0.18], [x, 14.14, 0.16], WHITE, FLOOD, [0.7, 0, 0]),
      block([0.36, 0.03, 0.18], [x, 14.14, -0.02], WHITE, GLOW, [0.7, 0, 0]),
    ]);
  return joined([mast, base, block([2.2, 0.1, 0.1], [0, 14.05, 0], GALV), ...arms]);
};
