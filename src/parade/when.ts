import { table } from "./ranks.ts";

/** What the band knows of the day. `wet`: rain or snow that falls, 0 to 1. */
export interface Sky { month: number; hour: number; day: number; wet: number }
/** Which way they march now, or null when they stay at home: in summer, at their hours, when it is dry. */
export const dueOf = ({ month, hour, day, wet }: Sky, rows = table): string | null => {
  if (wet > rows.wet || !rows.months.includes(month) || !rows.hours.some((h) => hour >= h && hour < h + rows.lasts)) return null;
  return month === rows.feast.month && day === rows.feast.day ? rows.feast.way : "hill";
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
