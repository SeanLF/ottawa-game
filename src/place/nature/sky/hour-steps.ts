import { z } from "zod";
import rows from "./hour-steps.json" with { type: "json" };

const HOURS: readonly number[] = z.array(z.number().min(0).max(24)).min(1).parse(rows);
export const nextHour = (hour: number, by: 1 | -1): number => {
  const at = by > 0 ? HOURS.findIndex((h) => h > hour + 0.01) : HOURS.findLastIndex((h) => h < hour - 0.01);
  return HOURS[at < 0 ? (by > 0 ? 0 : HOURS.length - 1) : at];
};
