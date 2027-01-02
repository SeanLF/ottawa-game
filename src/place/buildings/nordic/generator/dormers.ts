import type { House } from "./house-styles.ts";
import { rounded } from "./instanced-kit.ts";
import type { Spot } from "./mesh-writer.ts";
import type { Roof } from "./roof.ts";
import { reachAt } from "./roof.ts";
import { DORMER } from "./trim-pieces.ts";

export type Dormer = { side: number; at: number; sill: number; height: number; out: number; u: Spot; reach: Spot };
const PITCH = 2.7;
const EDGE = 0.7;
const TALLEST = 1.35;
const PROUD = 0.12;
const STEEP = 0.95;
const [LARGE, SMALL] = [1.2, 0.8];
const [FIRST, ROW, SPACE] = [0.55, 2.25, 2.15];
function inRows(b: House, roof: Roof): Dormer[] {
  const { rise } = b.roof;
  const half = roof.knots[roof.knots.length - 1][0];
  if (rise / half < STEEP) return [];
  return roof.slopes
    .filter((side) => b.sides[side].face === "front" || b.roof.kind === "gable")
    .flatMap((side) =>
      Array.from({ length: b.style?.rows ?? 0 }, (_, row): Dormer[] => {
        const height = row ? SMALL : LARGE;
        const sill = FIRST + row * ROW + (row > 1 ? (row - 1) * (SMALL - LARGE + 0.1) : 0);
        const top = sill + height + DORMER.gable + 0.3;
        if (top > rise) return [];
        const { width } = b.sides[side];
        const count = Math.max(1, Math.floor((width - 0.6) / SPACE) - row);
        const reach: Spot = [reachAt(roof, sill + 0.02), reachAt(roof, sill + height)];
        const out = PROUD - reach[0];
        return Array.from({ length: count }, (_, k) => {
          const at = width / 2 + (k - (count - 1) / 2) * SPACE;
          return { side, at, sill: b.eaves + sill, height, out, u: [at - DORMER.half, at + DORMER.half], reach };
        });
      }).flat(),
    );
}
export function dormersOf(b: House, roof: Roof): Dormer[] {
  const { kind, rise } = b.roof;
  if (b.style && (kind === "gable" || kind === "facing")) return inRows(b, roof);
  if (kind !== "mansard" && kind !== "bellcast") return [];
  const sill = kind === "mansard" ? 0.35 : rise * 0.34;
  const height = rounded(Math.min(rise * 0.5, TALLEST));
  const reach: Spot = [reachAt(roof, sill + 0.02), reachAt(roof, sill + height)];
  const out = Math.min(0, PROUD - reach[0]);
  return roof.slopes.flatMap((side) => {
    const { width } = b.sides[side];
    const count = Math.floor((width - EDGE) / PITCH) || (width > PITCH ? 1 : 0);
    return Array.from({ length: count }, (_, k) => {
      const at = ((k + 0.5) * width) / count;
      return { side, at, sill: b.eaves + sill, height, out, u: [at - DORMER.half, at + DORMER.half] as Spot, reach };
    });
  });
}
