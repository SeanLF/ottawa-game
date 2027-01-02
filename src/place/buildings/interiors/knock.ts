import { versionOf } from "../../../base/city-styles/city.ts";
import { me } from "../../../base/core/runtime-globals.ts";
import { world } from "../../../base/core/world-settings.ts";
import { waits } from "../../street/daily-schedule/door-waiting.ts";
import { day } from "../../street/daily-schedule/index.ts";
import { type Blueprint, placed } from "./blueprint.ts";
import { opensFor, turnedAway, type When } from "./visits.ts";

const ASIDE = 1.5,
  BEFORE = 3,
  LEAVES = 9;
const when = (): When => {
  const { hour, style } = world.get(),
    { month, day: date } = day();
  return { style, month, day: date, hour, always: versionOf(style)?.open === true };
};
export const refusal = (h: Pick<Blueprint, "cities" | "visits">): string | null => turnedAway(h, when());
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
