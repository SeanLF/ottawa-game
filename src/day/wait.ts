import { hush, note } from "../chrome/view";
import { input } from "../core/controls";
import { world } from "../core/world";
import { dated, day, goesOn } from "./index";
import { clock, type Opens, waitSays } from "./shut.ts";

const HOLD = 6000;
let until: (Opens & { near: () => boolean }) | null = null;
/** He stands before a shut door: one press, and it is the hour at which it opens. With no such hour it only says why. */
export const waits = (says: string, opens: Opens | null, near: () => boolean): void => {
  until = opens && { ...opens, near };
  if (opens) note({ symbol: "", says: waitSays(opens, world.get().hour), action: "arms" }, HOLD);
  else note({ symbol: "door.left.hand.closed", says }, HOLD);
};
/** He stands where something begins later: one press, and it begins. */
export const awaited = (name: string, from: number, at: number, near: () => boolean): void => {
  until = { days: 0, hour: at, near };
  note({ symbol: "", says: `${name} starts at ${clock(from)}. Wait until then`, action: "arms" }, HOLD);
};
/** He looks for an animal at an hour at which it sleeps. */
export const comesOut = (name: string, from: number, near: () => boolean): void => {
  until = { days: 0, hour: from, near };
  note({ symbol: "", says: `${name} come out at ${clock(from)}. Wait until then`, action: "arms" }, HOLD);
};
/** It is that hour now. */
export const skips = ({ days, hour }: Opens): void => {
  world.set({ hour, now: false });
  day();
  if (days) goesOn(days);
};
/** To what is on at another time of the year. */
export const visits = (to: { month: number; day?: number; hour: number }): void => {
  world.set({ month: to.month, hour: to.hour, now: false });
  day();
  if (to.day) dated(to.month, to.day);
};
input.on("wait", () => {
  if (!until?.near()) return false;
  const to = until;
  until = null;
  hush();
  skips(to);
  return true;
});
