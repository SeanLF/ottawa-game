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
  see: number[];
  days?: number[][];
  at?: number;
  red?: true;
}
export type Spot = [number, number];
export type Hangs = { model: string; from: number; to: number; every: number; tilt: number };
export type AtPiece = { model: string; at: Spot; face: number };
export type RowPiece = { model: string; rows: number[]; seats: number; every: number; face: number };
export type CrowdPiece = {
  crowd: number;
  between: Spot;
  half: number;
  mingles?: boolean;
  leaves?: number;
  paved?: boolean;
  aside?: number;
  lively?: boolean;
};
export type BandPiece = { band: Spot };
export type GroupPiece = { group: number; at: Spot; team: number };
export type FlagPiece = { flags: [Spot, Spot]; every: number };
export type Piece = Hangs | AtPiece | RowPiece | CrowdPiece | BandPiece | GroupPiece | FlagPiece;
export interface EventRow extends Event {
  grass?: boolean;
  shirts?: number;
  free: [number, number, number][];
  carpets: [number, number, number][];
  pieces: Piece[];
}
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
export const named: readonly Event[] = [...(sky.found as readonly Event[]), ...all].filter(
  (e, k, list) => list.findIndex((o) => o.name === e.name) === k,
);
const comes = (e: Event, month: number, style: Style, day: number | null): boolean =>
  e.months.includes(month) &&
  (e.city === "both" || e.city === style) &&
  (!e.days || e.days.some(([m, d]) => m === month && d === day));
export const stands = (e: Event, month: number, style: Style, day: number | null = null): boolean =>
  comes(e, month, style, day) &&
  (Boolean(e.days) ||
    !all.some(
      (o) =>
        o.days &&
        comes(o, month, style, day) &&
        Math.hypot(o.line[0][0] - e.line[0][0], o.line[0][1] - e.line[0][1]) < o.half,
    ));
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
export const covers = (x: number, y: number, month: number, style: Style, day: number | null = null): Event | null =>
  all.find((e) => stands(e, month, style, day) && beside(e.line, x, y) <= e.half) ?? null;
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
export const soon = (month: number): readonly Event[] => {
  const wait = (e: Event): number => Math.min(...e.months.map((m) => (m - month + 12) % 12)),
    next = Math.min(...named.map(wait));
  return named.filter((e) => wait(e) === next);
};
const NEAR = 160;
const by = (e: Event, x: number, y: number): boolean =>
  e.half ? beside(e.line, x, y) <= e.half : Math.hypot(e.see[0] - x, e.see[1] - y) < NEAR;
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
export const moment: { now: { month: number; hour: number; style: Style; day: number | null } | null } = { now: null };
export const goesOn = (x: number, y: number, beyond: number, now = moment.now): boolean =>
  now !== null &&
  [...(sky.found as readonly Event[]), ...all].some(
    (e) =>
      comes(e, now.month, now.style, now.day) &&
      open(e, now.hour) &&
      (e.half ? beside(e.line, x, y) <= e.half + beyond : by(e, x, y)),
  );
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
