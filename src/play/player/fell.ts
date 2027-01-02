import { STEP } from "./treads.ts";

type Water = "canal" | "river";
type Origin = "stairs" | "roof" | "ground";
export interface Footing {
  z: number;
  on: Origin | Water | null;
  overWater?: boolean;
}
interface Descent {
  z: number;
  on: Origin | Water;
}
interface Fall {
  from: Descent | null;
  event: { kind: Water | Exclude<Origin, "ground">; much: number } | null;
}
const water = (on: Footing["on"]): on is Water => on === "canal" || on === "river";

export const fell = (from: Descent | null, was: Footing, now: Footing): Fall => {
  if (was.on !== null) from = { z: was.z, on: was.on };
  if (from && water(from.on) && !now.overWater && !water(now.on)) from = null;
  if (now.on === null) return { from, event: null };
  if (water(now.on))
    return {
      from: { z: now.z, on: now.on },
      event: from && water(from.on) ? null : { kind: now.on, much: Math.max(0, (from?.z ?? was.z) - now.z) },
    };
  const much = from ? from.z - now.z : 0;
  const kind = from?.on === "roof" ? "roof" : from?.on === "stairs" || now.on === "stairs" ? "stairs" : null;
  return { from: null, event: was.on === null && kind && much > STEP.down ? { kind, much } : null };
};
