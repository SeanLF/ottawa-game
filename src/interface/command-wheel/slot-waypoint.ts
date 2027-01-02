import { cityOf } from "../../base/city-styles/city.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { buses, day } from "../../place/street/daily-schedule/index.ts";
import { collectionHour } from "../../place/street/street-life/works.ts";
import { firstOf, type Own } from "../../play/police/garage.ts";
import { shelf } from "../../play/police/garage-storage.ts";
import { roamsNow, versionOf } from "./slot-availability.ts";
import { placeOf } from "./slot-destinations.ts";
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
