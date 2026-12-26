import { table } from "./ranks.ts";
import { drill, GUARD } from "./shows.ts";

/** What the band knows of the day. `wet`: rain or snow that falls, 0 to 1. */
export interface Sky { month: number; hour: number; day: number; wet: number }
const day2 = (month: number, day: number): number => month * 100 + day, within = (hours: readonly number[], lasts: number, hour: number): boolean => hours.some((h) => hour >= h && hour < h + lasts);
/** Which parade is due now, or null: in summer, at its hours, when it is dry. */
export const dueOf = ({ month, hour, day, wet }: Sky, rows = table): string | null => {
  if (wet > rows.wet) return null;
  const feast = month === rows.feast.month && day === rows.feast.day;
  /** On the day of the great crowd there is no room on the lawn for the guard. */
  if (!feast && day2(month, day) >= day2(...drill.from) && day2(month, day) <= day2(...drill.to) && within(drill.hours, drill.lasts, hour)) return GUARD;
  if (!rows.months.includes(month) || !within(rows.hours, rows.lasts, hour)) return null;
  return feast ? rows.feast.way : "hill";
};
/** `since`: seconds since the drums began, and which way; `rests`: until they may begin again. */
export interface Turn { way: string | null; since: number; rests: number }
export const idle = (): Turn => ({ way: null, since: 0, rests: 0 });
/** They fall in and fall out only where he does not see it. A march that has begun is played to its end, unless it begins to rain. */
export const turned = (was: Turn, dt: number, { due, over, wet, sees }: { due: string | null; /** When this march is over. */ over: number; wet: boolean; /** Whether he looks at the place where they are, or would be. */ sees: boolean }): Turn => {
  if (was.way === null) { const rests = Math.max(0, was.rests - dt); return due !== null && rests === 0 && !sees ? { way: due, since: 0, rests: 0 } : { ...was, rests }; }
  const since = was.since + dt;
  return (since > over || wet) && !sees ? { way: null, since: 0, rests: table.rests } : { ...was, since };
};
