import { type Flight, flatAt } from "./flight.ts";
import raw from "./painted.json" with { type: "json" };

type Spot = [x: number, y: number, z: number];
/** A flat piece of a riser, its corners from the lower left when he looks up the stair. */
export interface Band {
  corners: [Spot, Spot, Spot, Spot];
  tone: string;
  step: number;
}
const PROUD = 0.012;
/** The painted fronts of the steps of one work: bands of colour in the middle, its ground on both sides, from the lowest flight to the highest. */
export const bandsOf = (
  flights: readonly Flight[],
  { stairs, ground, tones, share }: Pick<(typeof raw)[number], "stairs" | "ground" | "tones" | "share"> = raw[0],
): Band[] => {
  const mine = flights.filter((f) => stairs.includes(f.stair.id)).sort((a, b) => a.foot - b.foot),
    all = mine.reduce((sum, f) => sum + f.risers.length, 0);
  let step = -1;
  return mine.flatMap((f) => {
    const half = f.stair.wide / 2,
      edge = half * share,
      fronts = f.risers.map((s) => Math.round(s * 1000) / 1000);
    return f.cuts
      .filter((c) => fronts.includes(c.s))
      .flatMap(({ s, x, y, nx, ny }): Band[] => {
        step += 1;
        const top = flatAt(f, s + 1e-3),
          low = top - f.rise,
          at = (off: number, z: number): Spot => [x + nx * off - ny * PROUD, y + ny * off + nx * PROUD, z],
          piece = (left: number, right: number, tone: string): Band => ({
            corners: [at(left, low), at(right, low), at(right, top), at(left, top)],
            tone,
            step,
          });
        return [
          piece(half, edge, ground),
          piece(edge, -edge, tones[Math.min(tones.length - 1, Math.floor((step / all) * tones.length))]),
          piece(-edge, -half, ground),
        ];
      });
  });
};
export const painted = raw;
