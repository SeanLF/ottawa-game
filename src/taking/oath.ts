import { crowdDay } from "../events/mass/areas";
import { world } from "../world";
import { dressed } from "../you/feast.ts";
import { sworn } from "./peace.ts";

/** Whether what he has on now forbids weapons and theft. */
export const oath = (): boolean => { const { costume } = world.get().who; return sworn(costume, dressed(crowdDay(), costume)); };
