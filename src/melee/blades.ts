import { z } from "zod";
import { type GunId, isGun } from "../games/zombies/guns.ts";
import raw from "./blades.json" with { type: "json" };

const amount = z.number().positive(),
  swing = z.enum(["forehand", "backhand"]);
export type Swing = z.infer<typeof swing>;
const row = z.strictObject({
  says: z.string().min(1),
  sound: z.enum(["wood", "steel"]),
  hands: z.union([z.literal(1), z.literal(2)]),
  swings: z.array(swing).min(1),
  winds: amount,
  follows: amount,
  next: amount,
  reaches: amount,
  wide: amount.max(180),
  most: amount.int(),
  push: amount,
  breaks: amount,
  halts: amount,
  shakes: amount.max(1),
  rides: z.boolean().default(false),
  low: z.strictObject({ from: amount, reaches: amount, wide: amount, every: amount }).optional(),
});
export type Blade = z.infer<typeof row>;
export const blades = z
  .strictObject({ bat: row, sword: row, axe: row, pike: row, spade: row, glow: row, lance: row })
  .parse(raw);
export type BladeId = keyof typeof blades;
export const BLADES = Object.keys(blades) as BladeId[];
export const isBlade = (id: string): id is BladeId => id in blades;
export type ArmId = GunId | BladeId;
export const isArm = (id: string): id is ArmId => isGun(id) || isBlade(id);

export interface Stroke {
  how: Swing;
  since: number;
  turn: number;
  chain: number;
}
export const STILL: Stroke = { how: "backhand", since: -9, turn: -1, chain: 0 };
const LAST = 3,
  BEAT = 0.4,
  THIRD = { winds: 1.35, follows: 1.2, next: 1.5, reaches: 1.15, wide: 1.25, push: 1.9, breaks: 2.2, halts: 1.9 };
export const dealt = (b: Blade, { chain }: Stroke): Blade =>
  chain < LAST
    ? b
    : {
        ...b,
        winds: b.winds * THIRD.winds,
        follows: b.follows * THIRD.follows,
        next: b.next * THIRD.next,
        reaches: b.reaches * THIRD.reaches,
        wide: Math.min(180, b.wide * THIRD.wide),
        most: b.most + 2,
        push: b.push * THIRD.push,
        breaks: b.breaks * THIRD.breaks,
        halts: b.halts * THIRD.halts,
        shakes: 1,
      };
export const heavy = ({ chain }: Stroke): boolean => chain >= LAST;
export const swung = (was: Stroke, blade: Blade, t: number): Stroke => {
  const { swings, next, winds } = dealt(blade, was);
  if (t - was.since < winds + next) return was;
  const turn = t - was.since > winds + next * 3 ? 0 : (was.turn + 1) % swings.length;
  return { how: swings[turn], since: t, turn, chain: t - was.since > winds + next + BEAT ? 1 : (was.chain % LAST) + 1 };
};
export const couched = <T extends Spot & { wide?: number }>(
  him: Spot & { look: number },
  pace: number,
  all: Iterable<T>,
  blade: Blade,
  met: Map<T, number>,
  t: number,
): T[] => {
  const { low } = blade;
  if (!low || pace < low.from) return [];
  const now = swept(him, all, { ...blade, reaches: low.reaches, wide: low.wide }).filter(
    (b) => t - (met.get(b) ?? -Infinity) > low.every,
  );
  for (const [b, at] of met) if (t - at > low.every) met.delete(b);
  for (const b of now) met.set(b, t);
  return now;
};
export const lands = ({ since }: Stroke, { winds }: Blade, before: number, now: number): boolean =>
  since + winds > before && since + winds <= now;
export const frameAt = (
  { since }: Stroke,
  { winds, follows }: Blade,
  meets: number,
  frames: number,
  t: number,
): number | null => {
  const age = t - since;
  if (age < 0 || age >= winds + follows) return null;
  if (age < winds) return meets * (age / winds) ** 1.35;
  const u = (age - winds) / follows;
  return meets + (frames - 1 - meets) * (1 - (1 - u) ** 1.6);
};
interface Spot {
  x: number;
  y: number;
}
export const swept = <T extends Spot & { wide?: number }>(
  him: Spot & { look: number },
  all: Iterable<T>,
  { reaches, wide, most }: Blade,
): T[] =>
  [...all]
    .map((b) => ({
      b,
      far: Math.hypot(b.x - him.x, b.y - him.y),
      off: Math.abs(
        Math.atan2(
          Math.sin(Math.atan2(b.y - him.y, b.x - him.x) - him.look),
          Math.cos(Math.atan2(b.y - him.y, b.x - him.x) - him.look),
        ),
      ),
    }))
    .filter(({ far, off }) => far < reaches && (off < (wide * Math.PI) / 180 || far < 0.45))
    .sort((a, b) => a.far - b.far)
    .slice(0, most)
    .map(({ b }) => b);
