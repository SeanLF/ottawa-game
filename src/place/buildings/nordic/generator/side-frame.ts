import type { Layout } from "./js/facade.js";
import type { Frame } from "./mesh-writer.ts";

export const sideFrame = ({ width: w, depth: d }: Layout, side: number): Frame =>
  [
    { at: [w / 2, 0, -d / 2], u: [-1, 0, 0], out: [0, 0, -1] } as const,
    { at: [w / 2, 0, d / 2], u: [0, 0, -1], out: [1, 0, 0] } as const,
    { at: [-w / 2, 0, d / 2], u: [1, 0, 0], out: [0, 0, 1] } as const,
    { at: [-w / 2, 0, -d / 2], u: [0, 0, 1], out: [-1, 0, 0] } as const,
  ][side];
