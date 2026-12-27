import { among } from "../cities/city.ts";
import plan from "./when.json" with { type: "json" };

/** The track stands in February and the first week of March, and only on a frozen canal. */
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
/** The hours of the races. At any other hour the ice is free for practice. */
export const races = (hour: number): boolean => hour >= plan.races[0] && hour < plan.races[1];
