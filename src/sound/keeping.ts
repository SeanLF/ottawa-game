import { z } from "zod";
import raw from "./budget.json" with { type: "json" };

const size = z.int().positive(),
  table = z
    .strictObject({
      budgets: z.array(z.strictObject({ kind: z.enum(["phone", "other"]), bytes: size })),
      keepMs: size,
      light: size,
      single: z.number().positive(),
    })
    .parse(raw);

export interface Held {
  id: string;
  bytes: number;
  used: number;
  loading: boolean;
  stays?: boolean;
}
export const budgetFor = (small: boolean): number => {
  const kind = small ? "phone" : "other";
  const row = table.budgets.find((one) => one.kind === kind);
  if (!row) throw new Error(`no budget for ${kind}`);
  return row.bytes;
};
export const KEEP_MS = table.keepMs,
  LIGHT = table.light;
export const single = (
  { loop, told = false }: { loop: boolean | readonly number[]; told?: boolean },
  seconds: number,
): boolean => !loop && !told && seconds <= table.single;
export const evict = (
  held: readonly Held[],
  budget: number,
  now: number,
  keep = KEEP_MS,
  light = LIGHT,
): readonly string[] => {
  let total = held.reduce((sum, one) => sum + one.bytes, 0);
  if (total <= budget) return [];
  const go = held
    .filter((one) => !one.loading && !one.stays && one.bytes > light && now - one.used >= keep)
    .sort((a, b) => a.used - b.used);
  const gone: string[] = [];
  for (const one of go) {
    if (total <= budget) break;
    gone.push(one.id);
    total -= one.bytes;
  }
  return gone;
};
