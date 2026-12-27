import { me } from "../core/core";
import { day } from "../day/index";
import { waits } from "../day/wait";
import { versionOf } from "../cities/city";
import { world } from "../core/world";
import { type Blueprint, placed } from "./blueprint";
import { opensFor, turnedAway, type When } from "./visits";

const ASIDE = 1.5,
  BEFORE = 3,
  LEAVES = 9;
const when = (): When => {
  const { hour, style } = world.get(),
    { month, day: date } = day();
  return { style, month, day: date, hour, always: versionOf(style)?.open === true };
};
/** What he is told at the door of a hall now; null when it lets him in. */
export const refusal = (h: Pick<Blueprint, "cities" | "visits">): string | null => turnedAway(h, when());
/** Tells him once why a door stays shut, when he comes up to it, and again when the reason is another one. */
export const knock = (h: Blueprint): (() => void) => {
  const { own } = placed(h),
    deep = h.door.porch?.deep ?? 0,
    half = (h.door.porch?.half ?? h.door.open) + ASIDE;
  let told: string | null = null;
  const before = (): boolean => {
    const [x, y] = own(me.x, me.y);
    return me.lift < 1 && Math.abs(x) < half && y < 0 && y > -deep - BEFORE;
  };
  return () => {
    const [x, y] = own(me.x, me.y),
      near = before();
    if (told && Math.hypot(x, y + deep) > deep + LEAVES) told = null;
    if (!near || (me.indoors ?? null) !== null) return;
    const says = refusal(h);
    if (!says || says === told) return;
    told = says;
    waits(says, opensFor(h, when()), before);
  };
};
