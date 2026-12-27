import { note } from "../chrome/view";
import { crowdDay } from "../events/mass/areas";
import { world } from "../core/world";
import { dressed } from "../you/feast.ts";
import { refusal, sworn } from "./peace.ts";

/** Whether what he has on now keeps him from any crime: he takes nothing, nobody who did nothing is hurt by him, and nobody is afraid of him or comes after him. */
export const oath = (): boolean => {
  const { costume } = world.get().who;
  return sworn(costume, dressed(crowdDay(), costume));
};
/** He reaches for what is not his: it stays where it is, and he is told why. */
export const balks = (): boolean => {
  if (!oath()) return false;
  note({ symbol: "", says: refusal("outfit", world.get().who.costume) }, 3600);
  return true;
};
/** Who did something, and may be stopped by whoever keeps the peace. */
const crooks = new Set<object>();
/** Whom he can hit now. */
export const fair = (who: object | undefined): boolean => !oath() || (who !== undefined && crooks.has(who));
