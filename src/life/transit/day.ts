import { dayFor } from "../../server/days.ts";
import { PUBLIC } from "../../base/core/ways.ts";

const DAYS = "/data/buses";
export const timetable = async (): Promise<string> => {
  if (!PUBLIC) return "/buses";
  const r = await fetch(`${DAYS}/days.json`);
  if (!r.ok) throw new Error(`the days of the buses ${r.status}`);
  return `${DAYS}/${dayFor((await r.json()) as string[], new Date())}`;
};
