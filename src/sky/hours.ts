import rows from "./hours.json" with { type: "json" };

const HOURS: readonly number[] = rows;
export const nextHour = (hour: number, by: 1 | -1): number => {
  const at = by > 0 ? HOURS.findIndex((h) => h > hour + 0.01) : HOURS.findLastIndex((h) => h < hour - 0.01);
  return HOURS[at < 0 ? (by > 0 ? 0 : HOURS.length - 1) : at];
};
