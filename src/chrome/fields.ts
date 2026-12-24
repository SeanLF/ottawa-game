import type { z } from "zod";

export type Field = { path: string; says: string } & ({ kind: "choice"; options: { label: string; value: string }[] } | { kind: "amount"; low: number; high: number; step: number } | { kind: "toggle" });
const STEPS = 96;
const title = (s: string) => s[0].toUpperCase() + s.slice(1);
const inside = (path: string, all: string[]) => all.some((a) => path === a || path.startsWith(`${a}/`));
export const fieldsOf = (schema: z.core.JSONSchema.BaseSchema, words: Record<string, string> = {}, without: string[] = [], under = ""): Field[] => Object.entries(schema.properties ?? {}).flatMap(([name, one]): Field[] => {
  const path = `${under}/${name}`, named = { path, says: words[path] ?? title(name) };
  if (typeof one === "boolean" || inside(path, without)) return [];
  if (one.type === "object") return fieldsOf(one, words, without, path);
  if (one.enum) return [{ ...named, kind: "choice", options: one.enum.map((v) => ({ value: String(v), label: words[`${path}/${v}`] ?? title(String(v)) })) }];
  if (one.type === "boolean") return [{ ...named, kind: "toggle" }];
  if (one.type === "number" && one.minimum !== undefined && one.maximum !== undefined) return [{ ...named, kind: "amount", low: one.minimum, high: one.maximum, step: one.multipleOf ?? (one.maximum - one.minimum) / STEPS }];
  throw new Error(`no control for ${path}`);
});
const within = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
export const change = (f: Field, value: unknown, by: -1 | 1): unknown => {
  if (f.kind === "toggle") return by > 0;
  if (f.kind === "choice") return f.options[within(f.options.findIndex((o) => o.value === value) + by, 0, f.options.length - 1)].value;
  const at = (Number(value) - f.low) / f.step;
  return within(f.low + (by > 0 ? Math.floor(at + 1e-6) + 1 : Math.ceil(at - 1e-6) - 1) * f.step, f.low, f.high);
};
export const clock = (hour: number) => { const m = Math.round(hour * 60); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
