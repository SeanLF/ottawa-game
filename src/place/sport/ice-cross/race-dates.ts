import { among } from "../../../base/city-styles/city.ts";
import plan from "./race-dates.json" with { type: "json" };

export const stands = ({
  month,
  day,
  frozen,
  city,
}: {
  month: number;
  day: number;
  frozen: boolean;
  city: string;
}): boolean =>
  frozen &&
  among(plan.cities, city) &&
  plan.from.month <= month &&
  (month < plan.until.month || (month === plan.until.month && day <= plan.until.day));
export const races = (hour: number): boolean => hour >= plan.races[0] && hour < plan.races[1];
