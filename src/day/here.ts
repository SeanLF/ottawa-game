import flows from "../traffic/flow.json" with { type: "json" };
import levels from "../detail/levels.json" with { type: "json" };
import { type Mix, curve } from "./busy.ts";
import type { Day } from "./date.ts";
import { type Use, USES } from "./shape.ts";

export const PLACES = ["office", "home", "food", "bar", "shop", "market", "school", "park", "stay"] as const;
export type Place = (typeof PLACES)[number];
type Level = "least" | "low" | "medium" | "high";
type When = "work" | "saturday" | "sunday";
const placeOf: Record<Use, Place> = {
    work: "office",
    home: "home",
    food: "food",
    night: "bar",
    shop: "shop",
    school: "school",
    sight: "park",
    stay: "stay",
  },
  kindOf = (day: Day): When | "friday" =>
    day.kind === "feast" ? "sunday" : day.kind === "work" && day.weekday === 5 ? "friday" : day.kind,
  rowOf = (place: Place, day: Day): readonly number[] => {
    const when = kindOf(day),
      friday = when === "friday" ? (flows.friday as Record<string, readonly number[] | undefined>)[place] : undefined;
    return friday ?? flows.places[place][when === "friday" ? "work" : when];
  },
  rate = (place: Place, day: Day, hour: number): number => Math.min(1, curve(rowOf(place, day), hour));
export const howManyHereNow = (place: Place, day: Day, hour: number, level: Level = "high"): number =>
  rate(place, day, hour) * levels[level].people;
export const hereNow = (mix: Mix, day: Day, hour: number): number => {
  let sum = 0,
    total = 0;
  USES.forEach((use, k) => {
    const weight = mix[k] ?? 0;
    if (weight <= 0) return;
    sum += weight * rate(placeOf[use], day, hour);
    total += weight;
  });
  return total > 0 ? sum / total : rate("home", day, hour);
};
