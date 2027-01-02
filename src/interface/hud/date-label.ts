import { local } from "../../base/core/translation.ts";

const day = local(
  (locale) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }),
);
const old = local(
  (locale) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" }),
);
const TWO = (n: number): string => String(n).padStart(2, "0"),
  OLD = 1893;
export const whenOf = (d: { year: number; month: number; day: number }, hour: number, past: boolean): string => {
  const minutes = Math.floor((hour % 24) * 60 + 1e-6),
    at = new Date(Date.UTC(past ? OLD : d.year, d.month - 1, d.day));
  return `${(past ? old : day)().format(at)}, ${TWO(Math.floor(minutes / 60))}:${TWO(minutes % 60)}`;
};
