import { headOf } from "./curved-loft.ts";
import type { Spot } from "./mesh-writer.ts";

type Mouth = { line: Spot[]; deep: number; clear: { u: Spot; high: number } };
export type End = { wide: number; crown: number; roof: "vault" | "beams"; jamb: number; mouth?: Mouth };
const quiet = { wide: 3, crown: 3.2 };
function round(wide: number, crown: number): Spot[] {
  const half = wide / 2;
  const bow = { u: [-half, half] as Spot, y: [0, crown] as Spot, rise: half };
  return [[-half, 0], ...headOf(bow, 0, 24), [half, 0]];
}
export const ENDS = {
  brick: { ...quiet, roof: "vault", jamb: 0 },
  limestone: { ...quiet, roof: "vault", jamb: 0.3 },
  timber: { ...quiet, roof: "beams", jamb: 0.2 },
  roman: {
    ...{ wide: 4.2, crown: 3.35, roof: "vault", jamb: 0.36 },
    mouth: { line: round(4.2, 3.35), deep: 0.6, clear: { u: [-1.5, 1.5], high: 2.6 } },
  },
} satisfies Record<string, End>;
export type EndName = keyof typeof ENDS;
export const endOf = (name: EndName): End => ENDS[name];
