import rows from "./events.json" with { type: "json" };

export type Style = "today" | "solarpunk";
export interface Event { id: string; name: string; also: string; city: Style | "both"; months: number[]; hours: number[]; line: number[][]; half: number; see: number[] }
/** What the search and the map show: `until` in hours on the 24 h clock, above 24 after midnight; x, y is open ground, with `look` towards the event. */
export interface Found { id: string; name: string; also: string; until: number; x: number; y: number; look: number }
export const all = rows as readonly Event[];
/** The pieces of an event stand all month, day and night. */
export const stands = (e: Event, month: number, style: Style): boolean => e.months.includes(month) && (e.city === "both" || e.city === style);
/** People come only while it is open. */
export const open = ({ hours: [from, to] }: Event, hour: number): boolean => (hour >= from && hour < to) || hour + 24 < to;
export const on = (month: number, hour: number, style: Style): Found[] => all.filter((e) => stands(e, month, style) && open(e, hour)).map(({ id, name, also, hours: [, until], see: [x, y, look] }) => ({ id, name, also, until, x, y, look }));
const beside = ([[ax, ay], [bx, by]]: number[][], x: number, y: number): number => { const dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - dx * u, y - ay - dy * u); };
/** The event whose ground this is, so that nothing else is put there; null when the place is free this month. */
export const covers = (x: number, y: number, month: number, style: Style): Event | null => all.find((e) => stands(e, month, style) && beside(e.line, x, y) <= e.half) ?? null;
