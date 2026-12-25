import { z } from "zod";
import { NEEDS } from "../rides/needs.ts";
import raw from "./rides.json" with { type: "json" };

const phase = z.strictObject({ act: z.enum(["startle", "jog", "fist", "shield"]), lasts: z.number().positive(), pace: z.number().positive().optional() });
export const rides = z.strictObject({ reach: z.number().positive(), leaps: z.number().positive(), aside: z.number().positive(), spots: z.record(z.string(), z.strictObject({ every: z.number().positive(), needs: z.enum(NEEDS).optional(), dream: z.string().optional(), by: z.array(z.string()).min(1), out: z.number(), side: z.number(), turn: z.number(), long: z.number().positive() })), stands: z.strictObject({ share: z.number().min(0).max(1), room: z.number().positive(), most: z.number().int(), shared: z.strictObject({ model: z.string(), paint: z.string() }), at: z.record(z.string(), z.strictObject({ turn: z.number(), out: z.number(), side: z.number() })) }), takes: z.record(z.string(), z.strictObject({ ride: z.string(), says: z.string().min(1) })), robbed: z.array(phase).min(1) }).parse(raw);
export type Phase = z.infer<typeof phase>;
export interface Spot { x: number; y: number }

const HOLDS = 1.3, CLOSE = 1.3, BEHIND = -0.2, TURNED = 0.9;
/** The ride he means: near, and rather in front of him than beside. The one he was offered keeps the offer a little longer. */
export const meant = <T extends Spot>({ x, y, look }: Spot & { look: number }, all: Iterable<T>, reach: number, had: T | null): T | null => {
  let best: T | null = null, least = Infinity;
  for (const o of all) {
    const far = Math.hypot(o.x - x, o.y - y), front = far < 0.01 ? 1 : ((o.x - x) * Math.cos(look) + (o.y - y) * Math.sin(look)) / far;
    if (far > reach * (o === had ? HOLDS : 1) || (front < BEHIND && far > CLOSE)) continue;
    const worth = far - TURNED * front - (o === had ? 0.4 : 0);
    if (worth < least) { least = worth; best = o; }
  }
  return best;
};
/** What somebody does who lost the ride: `null` once they are over it. */
export const upset = (phases: readonly Phase[], since: number, t: number): (Phase & { since: number }) | null => {
  let from = since;
  for (const p of phases) { if (t < from + p.lasts) return { ...p, since: from }; from += p.lasts; }
  return null;
};
/** A free spot beside the ride, on his side first: there the rider lands. */
export const landing = ({ x, y, face }: Spot & { face: number }, by: Spot, far: number, free: (x: number, y: number) => boolean): Spot => {
  const left = (by.x - x) * -Math.sin(face) + (by.y - y) * Math.cos(face) >= 0 ? 1 : -1, spots = [[left, 0], [-left, 0], [left, -1], [-left, -1], [0, -1.6]].map(([side, back]) => ({ x: x + far * (-Math.sin(face) * side + Math.cos(face) * back), y: y + far * (Math.cos(face) * side + Math.sin(face) * back) }));
  return spots.find((s) => free(s.x, s.y)) ?? { x, y };
};
const ROAD = 9, EYES = 4.5;
/** Which way he sets off: as the ride stands, unless a wall is close before it, or so close behind it that the view has no room there. */
export const headway = ({ x, y, face }: Spot & { face: number }, free: (x: number, y: number) => boolean): number => {
  const run = (turn: number, most: number): number => { for (let d = 1; d <= most; d += 0.5) if (!free(x + Math.cos(turn) * d, y + Math.sin(turn) * d)) return d; return most; };
  const worth = (turn: number): number => run(turn, ROAD) + 2 * run(turn + Math.PI, EYES);
  let best = face, most = worth(face);
  for (const turn of [Math.PI, Math.PI / 2, -Math.PI / 2]) { const all = worth(face + turn); if (all > most) { most = all; best = face + turn; } }
  return best;
};
