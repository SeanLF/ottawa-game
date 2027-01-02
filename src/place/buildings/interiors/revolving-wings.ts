import type { Mason } from "./geometry-builder.ts";
import type { Point } from "./plan.ts";
import type { Tint } from "./triangle-buffer.ts";
export const HIGH = 2.35;
const RIM = 0.1,
  WOOD: Tint = [0.9, 0.9, 0.9],
  CLEAR: Tint = [1, 1, 1];
export const wings = (wood: Mason, glass: Mason, r: number): void => {
  for (let k = 0; k < 4; k += 1) {
    const a = Math.PI / 4 + (k * Math.PI) / 2,
      at = (far: number): Point => [far * Math.cos(a), far * Math.sin(a)],
      line = [...at(0.04), ...at(r - RIM)] as [number, number, number, number];
    for (const [low, top, thick] of [
      [0.04, 0.34, 0.05],
      [1.02, 1.08, 0.07],
      [HIGH - 0.12, HIGH, 0.05],
    ])
      wood.box(line, low, top, thick, WOOD);
    wood.block(at(r - RIM), a, [-0.06, 0.03], [-0.03, 0.03], [0.04, HIGH], WOOD);
    glass.wall(line, 0.34, HIGH - 0.12, CLEAR, false);
  }
};
