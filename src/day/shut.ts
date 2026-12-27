import { about, type Day, move } from "./date.ts";
import { table } from "./shape.ts";

/** Hours a room of this kind still stays open (above 0) or has been shut (below 0), at most 12. The shader lets every shop differ by up to half an hour. */
export const margin = (row: (typeof table.rooms)[number], day: Day, hour: number): number => {
  const of = (d: Day): [number, number] | undefined => {
    const open = row[d.kind];
    if (!open) return undefined;
    const end = row.late && d.weekday === 5 && d.kind === "work" ? row.late : open[1];
    return [open[0], d.shut === null || open[1] >= 24 ? end : Math.min(end, d.shut)];
  };
  const spans = (
    [
      [about(move(day, -1)), -24],
      [day, 0],
      [about(move(day, 1)), 24],
    ] as const
  ).flatMap(([d, off]) => {
    const s = of(d);
    return s && s[1] > s[0] ? [[s[0] + off, s[1] + off]] : [];
  });
  const joined: number[][] = [];
  for (const s of spans) {
    const last = joined.at(-1);
    if (last && s[0] <= last[1] + 0.01) last[1] = Math.max(last[1], s[1]);
    else joined.push([...s]);
  }
  return Math.max(
    -12,
    Math.min(
      12,
      joined.reduce((a, [from, to]) => Math.max(a, Math.min(hour - from, to - hour)), -12),
    ),
  );
};
/** When a room of this kind that is shut now opens next: how many days from now and at which hour, or null when not within a week. */
export const next = (
  row: (typeof table.rooms)[number],
  day: Day,
  hour: number,
): { days: number; hour: number } | null => {
  for (let k = Math.floor(hour * 4) + 1; k < 7 * 96; k += 1) {
    const days = Math.floor(k / 96),
      at = (k % 96) / 4;
    if (margin(row, days ? about(move(day, days)) : day, at + 0.01) > 0) return { days, hour: at };
  }
  return null;
};
/** One margin per room code, for the shader; a code that no row names stays open. */
export const margins = (day: Day, hour: number): number[] =>
  Array.from({ length: 12 }, (_, room) => {
    const row = table.rooms.find((r) => r.room === room);
    return row ? margin(row, day, hour) : 12;
  });
const curve = (row: readonly number[], hour: number): number => {
  const k = Math.floor(hour) % 24;
  return (row[k] + (row[(k + 1) % 24] - row[k]) * (hour - Math.floor(hour))) / 100;
};
/** The share of offices and of homes with a light on. */
export const lit = (day: Day, hour: number): [offices: number, homes: number] => {
  const kind = day.kind === "work" ? "work" : "rest";
  return [curve(table.lit.offices[kind], hour), curve(table.lit.homes[kind], hour)];
};
export interface Opens {
  days: number;
  hour: number;
}
/** The hour after so many more, or the next time that it is `until`. */
export const later = (now: number, by: { hours: number } | { until: number }): Opens => {
  const at = "hours" in by ? now + by.hours : by.until > now ? by.until : by.until + 24;
  return { days: Math.floor(at / 24), hour: at % 24 };
};
export const clock = (hour: number): string => {
  const m = Math.round(hour * 60) % 1440;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
};
/** What a shut door says: what time it is now, and when it opens. */
export const waitSays = ({ days, hour }: Opens, now: number): string =>
  `It's ${clock(now)}. ${days === 0 ? "Wait until it opens at" : days === 1 ? "Wait until it opens tomorrow at" : `Wait ${days} days until it opens at`} ${clock(hour)}`;
