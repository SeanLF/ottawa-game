import { pick } from "../cities/city.ts";
import type { State } from "../core/state.ts";
import table from "./shouts.json" with { type: "json" };

export type Call = "large" | "rare" | "level";
const { after, loud, rests } = table;
export { after, loud };
export const callsOf = (style: State["style"], what: Call): readonly string[] =>
  pick(table as unknown as Record<string, Record<Call, string[]>>, style)![what];
/** What he calls out now, or null while it is too soon. Never the same twice in a row, as long as there is another. */
export const called = (
  {
    style,
    what,
    now,
    last,
  }: { style: State["style"]; what: Call; now: number; last: { id: string; at: number } | null },
  luck: number,
): string | null => {
  if (last && what !== "rare" && now - last.at < rests) return null;
  const all = callsOf(style, what),
    fresh = all.filter((id) => id !== last?.id),
    from = fresh.length ? fresh : all;
  return from[Math.floor(luck * from.length)] ?? null;
};
