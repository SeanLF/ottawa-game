import { z } from "zod";
import raw from "./age-limits.json" with { type: "json" };
import { type Age, ages } from "./ages.ts";

const ids = z.array(z.string().min(1)).min(1),
  three = z.tuple([z.number(), z.number(), z.number()]),
  { says, rides, flies, holds, heads, round, arms, notice, gives, wares } = z
    .strictObject({
      why: z.string(),
      says: z.string().min(1),
      rides: ids,
      flies: ids,
      holds: ids,
      notice: z.string().min(1),
      gives: ids,
      wares: ids,
      heads: z.record(z.string(), three),
      round: three,
      arms: z.strictObject({ Female: z.string(), Male: z.string() }),
    })
    .parse(raw);
export const TOO_SMALL = says;
export const isYoung = (age: Age): boolean => ages[age].young === true;
export const mayRide = (age: Age, ride: string): boolean => !isYoung(age) || rides.includes(ride);
export const mayFly = (age: Age, fly: string): boolean => !isYoung(age) || flies.includes(fly);
export const mayHold = (age: Age, hand: string): boolean => !isYoung(age) || holds.includes(hand);
export const harmless = (hand: string): boolean => holds.includes(hand) || hand === "seeder" || hand === "marker";
export const keptFrom = (age: Age, ware: { id: string; gives: object }): string | null =>
  isYoung(age) && (wares.includes(ware.id) || gives.some((g) => g in ware.gives)) ? notice : null;
export const childOf = (
  id: string,
): { skull: readonly [number, number, number]; size: readonly number[]; arms: string } | null =>
  id in heads ? { skull: heads[id], size: round, arms: id.startsWith("Female") ? arms.Female : arms.Male } : null;
export const allowed = <S extends { ride: string; fly: string; who: { age: Age } }>(now: S): S => {
  const {
      ride,
      fly,
      who: { age },
    } = now,
    rests = mayRide(age, ride),
    stays = mayFly(age, fly);
  return rests && stays ? now : { ...now, ride: rests ? ride : "walk", fly: stays ? fly : "arms" };
};
