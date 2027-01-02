import { note } from "../../base/core/view.ts";
import { world } from "../../base/core/world.ts";
import { crowdDay } from "../../life/events/mass/areas.ts";
import { dressed } from "../character/feast.ts";
import { refusal, sworn } from "./protected-places.ts";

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
