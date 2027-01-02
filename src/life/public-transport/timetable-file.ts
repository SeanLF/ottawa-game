import { PUBLIC } from "../../base/core/public-paths.ts";
import { dayFor } from "../../server/days.ts";

const DAYS = "/data/buses";
export const timetable = async (): Promise<string> => {
  if (!PUBLIC) return "/buses";
  const r = await fetch(`${DAYS}/days.json`);
  if (!r.ok) throw new Error(`the days of the buses ${r.status}`);
  return `${DAYS}/${dayFor((await r.json()) as string[], new Date())}`;
};
