import type { EndName } from "./arch-ends.ts";
import { endOf } from "./arch-ends.ts";
import type { Hole } from "./build-site.ts";
import type { Layout } from "./js/facade.js";
import type { Spot } from "./mesh-writer.ts";

export type ArchWish = { u: number; end: EndName; inside: "door" | "window" };
export type Arch = ArchWish & { floors: Spot; edges: [street: Spot, court: Spot] };
export const ARCH = { rise: 0.42, beam: 0.16, pier: 0.5, step: 0.4 };
export function archHoles(b: Layout, { u, end, floors: [street, court] }: Arch): Hole[] {
  const { wide, crown, roof, mouth } = endOf(end);
  const foot = Math.min(street, court) - 0.6;
  const floor = Math.max(street, court);
  const top = floor + crown + (roof === "beams" ? ARCH.beam : 0);
  const hole = (middle: number, deep: number): Hole => {
    const plain = { y: [foot, top] as Spot, bottom: false, back: false };
    if (!mouth)
      return {
        ...{ ...plain, deep, u: [middle - wide / 2, middle + wide / 2] },
        ...(roof === "vault" ? { rise: ARCH.rise } : {}),
      };
    const line = mouth.line.map(([at, y], k): Spot => {
      const last = k === 0 || k === mouth.line.length - 1;
      return [middle + at, last ? foot : floor + y];
    });
    const across = line.map(([at]) => at);
    return { ...plain, deep: mouth.deep, u: [Math.min(...across), Math.max(...across)], line };
  };
  return [hole(u, b.depth), hole(b.width - u, 0)];
}
