const zone = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", dateStyle: "short" }),
  WEEK = 7 * 86400e3;
/** The timetable of the day in Ottawa, or the last one of the same day of the week when that one was never made. */
export const dayFor = (files: readonly string[], now: Date): string => {
  const today = zone.format(now),
    made = files.filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort(),
    same = made.filter((f) => f.slice(0, 10) <= today && (Date.parse(today) - Date.parse(f.slice(0, 10))) % WEEK === 0);
  return same.at(-1) ?? made.at(-1) ?? `${today}.json`;
};
