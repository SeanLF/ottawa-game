import { facing } from "./ice.ts";
import { placed, type Stop, wide } from "./lane.ts";
import rules from "./life.json" with { type: "json" };

export interface Guest {
  x: number;
  y: number;
  z: number;
  face: number;
  does: "stand" | "talk" | "hear" | "sit";
}
const lot = (k: number, n: number): number => {
  const v = Math.sin(k * 12.9898 + n * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
/** The benches on the ice: by the fire and along the lane, whoever sits there. */
export const seatsAt = (stop: Stop): Guest[] => guestsOf(stop, () => 0).filter((g) => g.does === "sit");
export const guestsAt = (stop: Stop): Guest[] => guestsOf(stop, lot);
const guestsOf = (stop: Stop, lot: (k: number, n: number) => number): Guest[] => {
  if (!wide(stop)) return [];
  const p = placed(stop),
    out: Guest[] = [],
    {
      huts,
      benches,
      fire,
      hut: [, deep],
    } = rules.winter;
  const add = (
    back: number,
    along: number,
    over: number,
    high: number,
    to: [along: number, over: number],
    does: Guest["does"],
  ) => {
    const { put } = facing(stop, p.side, back),
      [x, y, z] = put(along, over, high),
      [tx, ty] = put(...to, high);
    out.push({ x, y, z, face: Math.atan2(ty - y, tx - x), does });
  };
  if (p.hut >= 0) {
    add(huts.back, 0.5, 0.55, 0.16, [0.4, -3], "stand");
    const line = 1 + Math.floor(lot(stop.k, 1) * 3);
    for (let n = 0; n < line; n += 1)
      add(huts.back, -0.7 + n * 0.15, -deep / 2 - 0.95 - n * 0.95, 0.02, [-0.6, 0], n ? "hear" : "talk");
    if (lot(stop.k, 2) < 0.7)
      for (const s of [-1, 1])
        add(
          huts.back,
          2.75 + s * 0.45,
          -deep / 2 - 1.1,
          0.02,
          [2.75 - s * 0.45, -deep / 2 - 1.1],
          s > 0 ? "talk" : "hear",
        );
  }
  if (p.fire) {
    for (const s of [-1, 1])
      for (const o of [-0.5, 0.5])
        if (lot(stop.k, 3 + s + o) < 0.75) add(fire.back, s * fire.seat, o, 0.02, [0, o * 0.5], "sit");
    for (const a of [-2.1, -1.35, -0.8])
      if (lot(stop.k, a) < 0.75)
        add(
          fire.back,
          Math.cos(a) * 1.75,
          Math.sin(a) * 1.75,
          0.02,
          [0, 0],
          lot(stop.k, a + 5) < 0.5 ? "stand" : "hear",
        );
  }
  if (p.bench) for (const a of [-0.7, 0.5]) if (lot(stop.k, a) < 0.6) add(benches.back, a, 0, 0.02, [a, -3], "sit");
  return out;
};
