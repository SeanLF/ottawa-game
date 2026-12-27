import table from "./hints.json" with { type: "json" };

export interface Line {
  id: string;
  symbol: string;
  says: string;
}
export interface Now {
  /** Seconds of play so far. */ t: number /** When the last one came. */;
  last: number;
  x: number;
  y: number /** Houses are open as they are today, and only by day. */;
  open: boolean /** The name of what is on in the city now. */;
  event: string | null;
}
export const { places, rows } = table;
/** What to say now, or null. What stands right beside him comes first and sooner, then what is on, then what the menu has. */
export const line = (told: ReadonlySet<string>, { t, last, x, y, open, event }: Now): Line | null => {
  const since = t - last;
  if (t < table.first || since < table.near) return null;
  const by = open
    ? places.find((p) => !told.has(`in ${p.name}`) && Math.hypot(p.at[0] - x, p.at[1] - y) < p.reach)
    : undefined;
  if (by) return { id: `in ${by.name}`, symbol: "building.2.fill", says: `${by.name}: you can go inside` };
  if (since < table.gap) return null;
  if (event && !told.has(`on ${event}`))
    return { id: `on ${event}`, symbol: "calendar", says: `${event} is on now. Find it with Search.` };
  const next = rows.find((r) => !told.has(r.id) && t >= r.after);
  return next ? { id: next.id, symbol: next.symbol, says: next.says } : null;
};
