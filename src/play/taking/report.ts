import raw from "./report.json" with { type: "json" };

export interface Call<W> {
  what: W;
  ride: string;
  due: number;
}
const row = <T>(rows: readonly T[], leaves: number): T => rows[Math.min(rows.length, Math.max(1, leaves)) - 1];
export const direct = (what: string): boolean => raw.direct.includes(what);
export const phoned = <W>(
  { what, ride = "", leaves, sure = false }: { what: W; ride?: string; leaves: number; sure?: boolean },
  t: number,
  luck: () => number,
): Call<W> | null => {
  if (!sure && luck() >= row(raw.chance, leaves)) return null;
  const [soon, late] = row(raw.phones, leaves);
  return { what, ride, due: t + soon + (late - soon) * luck() };
};
export const rung = <W>(calls: readonly Call<W>[], t: number): { now: Call<W>[]; left: Call<W>[] } => ({
  now: calls.filter((call) => call.due <= t),
  left: calls.filter((call) => call.due > t),
});
export const answers = (was: number, before: number, leaves: number, t: number): number => {
  if (!leaves || leaves <= before) return was;
  const due = t + row(raw.answers, leaves);
  return before ? Math.min(was, due) : due;
};
