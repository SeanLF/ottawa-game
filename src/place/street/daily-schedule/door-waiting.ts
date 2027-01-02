import { input } from "../../../base/core/controls.ts";
import { hush, note } from "../../../base/core/ui-store.ts";
import { world } from "../../../base/core/world-settings.ts";
import { clock, type Opens, waitSays } from "./closing-times.ts";
import { dated, day, goesOn } from "./index.ts";

const HOLD = 6000;
let until: (Opens & { near: () => boolean }) | null = null;
export const waits = (says: string, opens: Opens | null, near: () => boolean): void => {
  until = opens && { ...opens, near };
  if (opens) note({ symbol: "", says: waitSays(opens, world.get().hour), action: "arms" }, HOLD);
  else note({ symbol: "door.left.hand.closed", says }, HOLD);
};
export const awaited = (name: string, from: number, at: number, near: () => boolean): void => {
  until = { days: 0, hour: at, near };
  note({ symbol: "", says: `${name} starts at ${clock(from)}. Wait until then`, action: "arms" }, HOLD);
};
export const comesOut = (name: string, from: number, near: () => boolean): void => {
  until = { days: 0, hour: from, near };
  note({ symbol: "", says: `${name} come out at ${clock(from)}. Wait until then`, action: "arms" }, HOLD);
};
export const skips = ({ days, hour }: Opens): void => {
  world.set({ hour, now: false });
  day();
  if (days) goesOn(days);
};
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
