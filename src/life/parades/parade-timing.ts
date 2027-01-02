import { table } from "./marcher-roles.ts";
import { drill, GUARD } from "./parade-schema.ts";

export interface Sky {
  month: number;
  hour: number;
  day: number;
  wet: number;
}
const day2 = (month: number, day: number): number => month * 100 + day,
  within = (hours: readonly number[], lasts: number, hour: number): boolean =>
    hours.some((h) => hour >= h && hour < h + lasts);
export const dueOf = ({ month, hour, day, wet }: Sky, rows = table): string | null => {
  if (wet > rows.wet) return null;
  if (
    day2(month, day) >= day2(...drill.from) &&
    day2(month, day) <= day2(...drill.to) &&
    within(drill.hours, drill.lasts, hour)
  )
    return GUARD;
  if (!rows.months.includes(month) || !within(rows.hours, rows.lasts, hour)) return null;
  return month === rows.feast.month && day === rows.feast.day ? rows.feast.way : "hill";
};
export interface Turn {
  way: string | null;
  since: number;
  rests: number;
}
export const idle = (): Turn => ({ way: null, since: 0, rests: 0 });
export const turned = (
  was: Turn,
  dt: number,
  {
    due,
    over,
    wet,
    sees,
  }: {
    due: string | null;
    over: number;
    wet: boolean;
    sees: boolean;
  },
): Turn => {
  if (was.way === null) {
    const rests = Math.max(0, was.rests - dt);
    return due !== null && rests === 0 && !sees ? { way: due, since: 0, rests: 0 } : { ...was, rests };
  }
  const since = was.since + dt;
  return (since > over || wet) && !sees ? { way: null, since: 0, rests: table.rests } : { ...was, since };
};
