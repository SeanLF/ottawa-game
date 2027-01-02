import { note } from "../../base/core/ui-store.ts";
import { tiny } from "../character/current-character.ts";
import { rules } from "./powers.ts";
import { small } from "./shrink-state.ts";

const EACH = 4.6,
  FIRST = 1.5;
let at = 0,
  was = false;
export const tells = (dt: number, free: boolean): void => {
  const now = tiny();
  if (now !== was) {
    was = now;
    at = 0;
  }
  if (!now || !free || small.led || at > FIRST + EACH * rules.told.length) return;
  const next = Math.floor((at + dt - FIRST) / EACH),
    last = Math.floor((at - FIRST) / EACH);
  at += dt;
  if (next !== last && next >= 0 && next < rules.told.length) note({ symbol: "", ...rules.told[next] }, EACH * 1000);
};
