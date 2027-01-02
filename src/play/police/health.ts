import { z } from "zod";
import type { Part } from "../games/zombies/gun-state.ts";
import raw from "./health.json" with { type: "json" };

const amount = z.number().positive(),
  blows = z.strictObject({ head: amount, chest: amount, belly: amount, leg: amount });
export const health = z
  .strictObject({
    full: amount,
    parts: amount.int(),
    smash: z.strictObject({ from: amount, watches: amount }),
    rests: amount,
    heals: amount,
    nip: amount,
    meal: amount,
    shield: z.number().min(0).max(1),
    flames: z.strictObject({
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
export const nipped = (life: Life, blow: number, t: number): Life =>
  struck(life, Math.min(blow, Math.max(0, life.left - health.nip)), t);
export const ate = (life: Life, much: number): Life => {
  const left = Math.min(health.full, life.left + much);
  return { ...life, left, fed: Math.min(health.full, life.fed + much - (left - life.left)) };
};
export const healed = (life: Life, t: number, dt: number): Life => {
  const lacks = health.full - life.left;
  if (lacks <= 0) return life;
  const meal = life.left > 0 ? Math.min(lacks, life.fed, health.meal * dt) : 0,
    own = t - life.hurt < health.rests ? 0 : health.heals * dt;
  return meal || own ? { ...life, left: Math.min(health.full, life.left + meal + own), fed: life.fed - meal } : life;
};
export const harm = (kind: keyof typeof health.harm, speed: number): number => {
  const { safe, each } = health.harm[kind];
  return Math.max(0, speed - safe) * each;
};
export const hearts = ({ left }: Life): [number, number] | null =>
  left >= health.full ? null : [Math.ceil((left / health.full) * 100), 100];
export const odds = (far: number, speed: number): number => {
  const { best, least, far: a, fast } = health.aim;
  return Math.max(least, best - far * a - speed * fast);
};
export const where = (roll: number): Part =>
  roll < health.aim.head ? "head" : roll > 1 - health.aim.leg ? "leg" : roll < 0.45 ? "belly" : "chest";
