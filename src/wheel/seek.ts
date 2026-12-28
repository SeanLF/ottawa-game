import { cityOf } from "../cities/city";
import { me, uni } from "../core/core";
import { world } from "../core/world";
import { buses, day } from "../day";
import { collectionHour } from "../street/works.ts";
import { firstOf, type Own } from "../taking/garage.ts";
import { shelf } from "../taking/shelf.ts";
import { placeOf } from "./place.ts";
import { roamsNow, versionOf } from "./roams.ts";
import type { Slot } from "./slots.ts";

export type Way = { to: readonly [number, number] } | { lend: Own };

export const wayTo = (s: Slot): Way | null => {
  const { style, hour } = world.get(),
    at = placeOf(s, me, style);
  if (at) return { to: at };
  const { works } = cityOf(style),
    snow = uni.uSeason.value.x,
    now = { snow, school: buses(), collecting: collectionHour(day().weekday, hour), works: Boolean(works) },
    own = roamsNow(s, now) ? firstOf(s.id) : null;
  if (!own || !s.found) return null;
  const seen = shelf.sees(s.found);
  return seen ? { to: seen } : { lend: { ...own, model: versionOf(s.found, snow) } };
};
