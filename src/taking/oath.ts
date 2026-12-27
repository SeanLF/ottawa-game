import { note } from "../core/view.ts";
import { crowdDay } from "../events/mass/areas";
import { world } from "../core/world";
import { dressed } from "../you/feast.ts";
import { refusal, sworn } from "./peace.ts";

export const oath = (): boolean => {
  const { costume } = world.get().who;
  return sworn(costume, dressed(crowdDay(), costume));
};
export const balks = (): boolean => {
  if (!oath()) return false;
  note({ symbol: "", says: refusal("outfit", world.get().who.costume) }, 3600);
  return true;
};
const crooks = new Set<object>();
export const fair = (who: object | undefined): boolean => !oath() || (who !== undefined && crooks.has(who));
