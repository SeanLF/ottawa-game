import type { Member } from "./habits.ts";
import { upright } from "./unhoused.ts";

export const letDown = (does: Member): Member | null => {
  const act = does.act === "shoulders" ? "lead" : does.act === "high" ? "led" : upright(does.act);
  if (!act) return null;
  return { ...does, act, side: act === "led" ? -0.52 : does.side && Math.max(0.6, does.side) };
};
