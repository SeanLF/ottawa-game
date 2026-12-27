import { type Table, table } from "./shape.ts";

type Kind = "work" | "saturday" | "sunday" | "feast";
export interface Date3 {
  year: number;
  month: number;
  day: number;
}
export interface Day extends Date3 {
  weekday: number;
  kind: Kind;
  name: string | null;
  school: boolean;
  shut: number | null;
}
const at = ({ year, month, day }: Date3): number => Date.UTC(year, month - 1, day),
  back = (ms: number): Date3 => {
    const d = new Date(ms);
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
  },
  DAY = 864e5;
const weekday = (d: Date3): number => new Date(at(d)).getUTCDay();
export const move = (d: Date3, days: number): Date3 => back(at(d) + days * DAY);
/** Easter Sunday, after the anonymous Gregorian rule (Meeus). */
export const easter = (year: number): Date3 => {
  const a = year % 19,
    b = Math.floor(year / 100),
    c = year % 100,
    d = Math.floor(b / 4),
    e = b % 4,
    g = Math.floor((8 * b + 13) / 25),
    h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    n = h + l - 7 * m + 114;
  return { year, month: Math.floor(n / 31), day: (n % 31) + 1 };
};
/** The day of a public holiday in one year, from its row in day.json. */
export const falls = (row: Table["holidays"][number], year: number): Date3 => {
  if ("easter" in row) return move(easter(year), row.easter);
  if ("nth" in row) {
    const first = { year, month: row.month, day: 1 };
    return move(first, ((row.weekday - weekday(first) + 7) % 7) + (row.nth - 1) * 7);
  }
  if ("before" in row) {
    const last = { year, month: row.month, day: row.before - 1 };
    return move(last, -((weekday(last) - row.weekday + 7) % 7));
  }
  return { year, month: row.month, day: row.day };
};
/** Ontario's school year: from the day after Labour Day to the last week of June, without Christmas, two weeks, and the week in the middle of March. */
const term = (d: Date3): boolean => {
  const labour = move(falls({ name: "", month: 9, weekday: 1, nth: 1 }, d.year), 1),
    monday = (month: number, day: number, year = d.year): number => {
      const from = { year, month, day };
      return at(move(from, (8 - weekday(from)) % 7));
    },
    now = at(d);
  if (d.month === 7 || d.month === 8 || (d.month === 6 && d.day > 26) || (d.month === 9 && now < at(labour)))
    return false;
  if (d.month === 12 && now >= monday(12, 19)) return false;
  if (d.month === 1 && now < monday(1, 2)) return false;
  return !(now >= monday(3, 10) && now < monday(3, 10) + 5 * DAY);
};
export const about = (d: Date3): Day => {
  const w = weekday(d),
    feast = table.holidays.find((row) => at(falls(row, d.year)) === at(d)),
    kind: Kind = feast ? "feast" : w === 0 ? "sunday" : w === 6 ? "saturday" : "work";
  return {
    ...d,
    weekday: w,
    kind,
    name: feast?.name ?? null,
    school: kind === "work" && term(d),
    shut: table.eves.find((e) => e.month === d.month && e.day === d.day)?.shut ?? null,
  };
};
/** In a reading week of the universities, from its Monday to its Friday. */
export const away = (d: Date3): boolean =>
  table.campus.breaks.some((row) => {
    const past = at(d) - at(falls(row, d.year));
    return past >= 0 && past < 5 * DAY;
  });
/** How many school buses belong among the cars just now, as one more weight beside the kinds in traffic.json. */
export const schoolbus = (d: Day, hour: number): number =>
  d.school && table.bus.hours.some(([a, b]) => hour >= a && hour < b) ? table.bus.share : 0;
/** An ordinary Wednesday in the middle of a month, or the one before when that is in a reading week: the day when somebody only chose a month. */
export const ordinary = (year: number, month: number): Date3 => {
  const mid = { year, month, day: 12 };
  const day = move(mid, (10 - weekday(mid)) % 7);
  return away(day) ? move(day, -7) : day;
};
