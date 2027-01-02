import table from "./hints.json" with { type: "json" };

export interface Line {
  id: string;
  symbol: string;
  says: string;
}
export interface Now {
  t: number;
  last: number;
  x: number;
  y: number;
  open: boolean;
  event: string | null;
}
export const { places, rows } = table;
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
