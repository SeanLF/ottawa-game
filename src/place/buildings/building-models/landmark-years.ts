import { atPoint, yearOf } from "../../../base/city-styles/city.ts";
import { past } from "../../../base/core/old-city-check.ts";
import { world } from "../../../base/core/world-settings.ts";
import type { Mark } from "./landmark-marks.ts";
import { openIn, standsIn } from "./landmark-parts.ts";

const yearAt = (x: number, y: number): number => yearOf(atPoint(world.get().style, past(x, y)), new Date());
export const standsNow = ({ part, mx, my }: Pick<Mark, "part" | "mx" | "my">): boolean =>
  !part || standsIn(part, yearAt(mx, my));
export const openAt = (x: number, y: number): boolean => openIn(yearAt(x, y), x, y);
