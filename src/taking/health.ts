import type { Part } from "../games/zombies/gun.ts";
import raw from "./health.json" with { type: "json" };
import { z } from "zod";

const amount = z.number().positive(),
  blows = z.strictObject({ head: amount, chest: amount, belly: amount, leg: amount });
/** What a shot does to him and to a Mountie, out of a hundred, and how he gets well again. */
export const health = z
  .strictObject({
    full: amount,
    parts: amount.int(),
    /** A blow of so many m/s throws him off his ride, and for so many seconds he sees what is left of it. */ smash:
      z.strictObject({ from: amount, watches: amount }),
    rests: amount,
    heals: amount,
    /** No animal brings him below this. */ nip: amount,
    /** What a meal gives him each second while he is hurt. */ meal: amount,
    shield: z.number().min(0).max(1),
    /** Who stands so near a burning car, in metres, loses this much each time. */ flames: z.strictObject({
      every: amount,
      takes: amount,
      near: amount,
    }),
    him: blows,
    mountie: blows,
    harm: z.record(z.enum(["landing", "crash", "struck"]), z.strictObject({ safe: amount, each: amount })),
    aim: z.strictObject({
      leaves: amount.int(),
      range: amount,
      settles: amount,
      each: amount,
      best: amount,
      least: amount,
      far: amount,
      fast: amount,
      head: amount,
      leg: amount,
    }),
  })
  .parse(raw);
/** `fed`: what is still in him of his meals. */
export interface Life {
  left: number;
  hurt: number;
  fed: number;
}
export const WHOLE: Life = { left: health.full, hurt: -Infinity, fed: 0 };
export const struck = (life: Life, blow: number, t: number): Life => ({
  ...life,
  left: Math.max(0, life.left - blow),
  hurt: t,
});
/** What an animal does to him: it hurts, and it never takes the last of his health. */
export const nipped = (life: Life, blow: number, t: number): Life =>
  struck(life, Math.min(blow, Math.max(0, life.left - health.nip)), t);
/** A meal helps at once with what he lacks. What he does not need yet stays in him until he is hurt. */
export const ate = (life: Life, much: number): Life => {
  const left = Math.min(health.full, life.left + much);
  return { ...life, left, fed: Math.min(health.full, life.fed + much - (left - life.left)) };
};
/** Out of fire for a while he gets well by himself; what he ate does not wait for that. */
export const healed = (life: Life, t: number, dt: number): Life => {
  const lacks = health.full - life.left;
  if (lacks <= 0) return life;
  const meal = life.left > 0 ? Math.min(lacks, life.fed, health.meal * dt) : 0,
    own = t - life.hurt < health.rests ? 0 : health.heals * dt;
  return meal || own ? { ...life, left: Math.min(health.full, life.left + meal + own), fed: life.fed - meal } : life;
};
/** What a hard landing or a crash costs at so many metres a second. */
export const harm = (kind: keyof typeof health.harm, speed: number): number => {
  const { safe, each } = health.harm[kind];
  return Math.max(0, speed - safe) * each;
};
/** His health for the bar on the screen: none while he is well. */
export const hearts = ({ left }: Life): [number, number] | null =>
  left >= health.full ? null : [Math.ceil((left / health.full) * 100), 100];
/** How likely a Mountie hits him: worse from afar, and worse while he runs or rides. */
export const odds = (far: number, speed: number): number => {
  const { best, least, far: a, fast } = health.aim;
  return Math.max(least, best - far * a - speed * fast);
};
export const where = (roll: number): Part =>
  roll < health.aim.head ? "head" : roll > 1 - health.aim.leg ? "leg" : roll < 0.45 ? "belly" : "chest";
