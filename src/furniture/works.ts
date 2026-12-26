import type { Kind, Row, Stock } from "./stock.ts";
import works from "./works.json" with { type: "json" };

const CELL = 128, GENERIC: ReadonlySet<string> = new Set(["statue", "bust"]), /** A ring, stones or a sail for an artwork that nobody has drawn yet: its place stays empty until the real one stands there. */ MADE_UP = "art";
const cellOf = (x: number, y: number): string => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
export const withWorks = <T extends Pick<Stock, "kinds" | "rows">>(data: T): T => {
  const had = data.kinds ?? [], taken = works.flatMap((w) => w.instead), kept = ([kind, x, y]: Row): boolean => had[kind].name !== MADE_UP && (!GENERIC.has(had[kind].name) || !taken.some(([tx, ty, r]) => Math.hypot(x - tx, y - ty) < r)), rows: Record<string, Row[]> = Object.fromEntries(Object.entries(data.rows ?? {}).map(([key, list]) => [key, list.filter(kept)]));
  works.forEach(({ at: [x, y], face }, k) => { (rows[cellOf(x, y)] ??= []).push([had.length + k, x, y, face, 0]); });
  return { ...data, rows, kinds: [...had, ...works.map(({ see, near, parts, solid }): Kind => ({ name: "art", city: 0, see, near, looks: [{ parts: parts as Kind["looks"][number]["parts"] }], solid: solid as Kind["solid"] }))] };
};
