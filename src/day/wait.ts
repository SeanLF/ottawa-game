import { hush, note } from "../chrome/view";
import { input } from "../controls";
import { world } from "../world";
import { day, goesOn } from "./index";
import { type Opens, waitSays } from "./shut.ts";

const HOLD = 6000;
let until: (Opens & { near: () => boolean }) | null = null;
/** He stands before a shut door: one press, and it is the hour at which it opens. With no such hour it only says why. */
export const waits = (says: string, opens: Opens | null, near: () => boolean): void => {
  until = opens && { ...opens, near };
  if (opens) note({ symbol: "", says: waitSays(opens, world.get().hour), action: "arms" }, HOLD); else note({ symbol: "door.left.hand.closed", says }, HOLD);
};
/** It is that hour now. */
export const skips = ({ days, hour }: Opens): void => { world.set({ hour, now: false }); day(); if (days) goesOn(days); };
input.on("wait", () => {
  if (!until?.near()) return false;
  const to = until;
  until = null;
  hush();
  skips(to);
  return true;
});
