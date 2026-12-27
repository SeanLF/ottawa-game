import { note } from "../chrome/view";
import { tiny } from "../you/who";
import { rules } from "./powers.ts";
import { small } from "./small.ts";

const EACH = 4.6,
  FIRST = 1.5;
let at = 0,
  was = false;
/** Says once what a toddler can do, one after the other, from the moment on in which he is one and walks about. */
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
