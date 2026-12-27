import rows from "./events.json" with { type: "json" };
import sky from "./shows.json" with { type: "json" };

export type Style = "today" | "solarpunk";
export interface Event {
  id: string;
  name: string;
  also: string;
  city: Style | "both";
  months: number[];
  hours: number[];
  line: number[][];
  half: number;
  see: number[] /** Month and day, for what is on for single days. */;
  days?: number[][] /** The hour to come, where it is best. */;
  at?: number /** The guests come in red and white, with flags. */;
  red?: true;
}
/** What the search and the map show: `until` in hours on the 24 h clock, above 24 after midnight; x, y is open ground, with `look` towards the event. */
export interface Found {
  id: string;
  name: string;
  also: string;
  until: number;
  x: number;
  y: number;
  look: number;
}
export const all = rows as readonly Event[];
/** With those that take no ground: a show in the sky for one day. What happens in two places has one name and is found once, first in the list of the sky, which knows the best place. */
export const named: readonly Event[] = [...(sky.found as readonly Event[]), ...all].filter(
  (e, k, list) => list.findIndex((o) => o.name === e.name) === k,
);
const comes = (e: Event, month: number, style: Style, day: number | null): boolean =>
  e.months.includes(month) &&
  (e.city === "both" || e.city === style) &&
  (!e.days || e.days.some(([m, d]) => m === month && d === day));
/** The pieces of an event stand all month, day and night. One for a single day takes the place of whatever has the same ground that month. */
export const stands = (e: Event, month: number, style: Style, day: number | null = null): boolean =>
  comes(e, month, style, day) &&
  (Boolean(e.days) ||
    !all.some(
      (o) =>
        o.days &&
        comes(o, month, style, day) &&
        Math.hypot(o.line[0][0] - e.line[0][0], o.line[0][1] - e.line[0][1]) < o.half,
    ));
/** People come only while it is open. */
export const open = ({ hours: [from, to] }: Event, hour: number): boolean =>
  (hour >= from && hour < to) || hour + 24 < to;
export const on = (month: number, hour: number, style: Style, day: number | null = null): Found[] =>
  all
    .filter((e) => stands(e, month, style, day) && open(e, hour))
    .map(({ id, name, also, hours: [, until], see: [x, y, look] }) => ({ id, name, also, until, x, y, look }));
const beside = ([[ax, ay], [bx, by]]: number[][], x: number, y: number): number => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
/** The event whose ground this is, so that nothing else is put there; null when the place is free this month. */
export const covers = (x: number, y: number, month: number, style: Style, day: number | null = null): Event | null =>
  all.find((e) => stands(e, month, style, day) && beside(e.line, x, y) <= e.half) ?? null;
/** When to go there: at once if it is on, else in the next month that has it, and a while after it opens. The day matters only where it lasts single days. */
export const when = (e: Event, month: number, hour: number): { month: number; day?: number; hour: number } | null => {
  if (e.months.includes(month) && open(e, hour) && !e.days) return null;
  const next = [...e.months].sort((a, b) => ((a - month + 12) % 12) - ((b - month + 12) % 12))[0],
    day = e.days?.find(([m]) => m === next)?.[1],
    [from, to] = e.hours;
  return {
    month: next,
    ...(day !== undefined && { day }),
    hour: open(e, hour) ? hour : (e.at ?? from + Math.min(3, (to - from) / 2)),
  };
};
/** What is on this month, else what comes next: nobody looks for a festival he does not know of. */
export const soon = (month: number): readonly Event[] => {
  const wait = (e: Event): number => Math.min(...e.months.map((m) => (m - month + 12) % 12)),
    next = Math.min(...named.map(wait));
  return named.filter((e) => wait(e) === next);
};
/** Metres from the pin that still count as being there, for what has no ground of its own. */
const NEAR = 160;
const by = (e: Event, x: number, y: number): boolean =>
  e.half ? beside(e.line, x, y) <= e.half : Math.hypot(e.see[0] - x, e.see[1] - y) < NEAR;
/** What is on where he stands. */
export const attends = (
  x: number,
  y: number,
  month: number,
  hour: number,
  style: Style,
  day: number | null = null,
): string[] =>
  [...(sky.found as readonly Event[]), ...all]
    .filter((e) => comes(e, month, style, day) && open(e, hour) && by(e, x, y))
    .map((e) => e.id);
/** The hour it is in the city, set by whoever puts the events up; null in the 1890s, which have none. */
export const moment: { now: { month: number; hour: number; style: Style; day: number | null } | null } = { now: null };
/** Whether something is on here, or within so many metres of here. */
export const goesOn = (x: number, y: number, beyond: number, now = moment.now): boolean =>
  now !== null &&
  [...(sky.found as readonly Event[]), ...all].some(
    (e) =>
      comes(e, now.month, now.style, now.day) &&
      open(e, now.hour) &&
      (e.half ? beside(e.line, x, y) <= e.half + beyond : by(e, x, y)),
  );
/** What begins where he stands later the same day: the hour does not move by itself, so he would wait for it in vain. */
export const awaits = (
  x: number,
  y: number,
  month: number,
  hour: number,
  style: Style,
  day: number | null = null,
): { id: string; name: string; from: number; at: number } | null => {
  const [e] = named
    .filter((o) => comes(o, month, style, day) && o.hours[0] > hour && by(o, x, y))
    .sort((a, b) => a.hours[0] - b.hours[0]);
  return e ? { id: e.id, name: e.name, from: e.hours[0], at: e.at ?? e.hours[0] } : null;
};
