import type { z } from "zod";

export type Field = { path: string; says: string } & (
  | { kind: "choice"; options: { label: string; value: string }[] }
  | { kind: "amount"; low: number; high: number; step: number }
  | { kind: "toggle" }
  | { /** One answer of a choice that stands there as a picture of its own. */ kind: "one"; of: string; value: string }
);
const STEPS = 96;
const title = (s: string) => s[0].toUpperCase() + s.slice(1);
const inside = (path: string, all: string[]) => all.some((a) => path === a || path.startsWith(`${a}/`));
export const fieldsOf = (
  schema: z.core.JSONSchema.BaseSchema,
  words: Record<string, string> = {},
  without: string[] = [],
  under = "",
): Field[] =>
  Object.entries(schema.properties ?? {}).flatMap(([name, one]): Field[] => {
    const path = `${under}/${name}`,
      named = { path, says: words[path] ?? title(name) };
    if (typeof one === "boolean" || inside(path, without)) return [];
    if (one.type === "object") return fieldsOf(one, words, without, path);
    if (one.enum)
      return one.enum.length < 2
        ? []
        : [
            {
              ...named,
              kind: "choice",
              options: one.enum.map((v) => ({ value: String(v), label: words[`${path}/${v}`] ?? title(String(v)) })),
            },
          ];
    if (one.type === "boolean") return [{ ...named, kind: "toggle" }];
    if (one.type === "number" && one.minimum !== undefined && one.maximum !== undefined)
      return [
        {
          ...named,
          kind: "amount",
          low: one.minimum,
          high: one.maximum,
          step: one.multipleOf ?? (one.maximum - one.minimum) / STEPS,
        },
      ];
    throw new Error(`no control for ${path}`);
  });
export const apart = (f: Field): Field[] =>
  f.kind === "choice"
    ? f.options.map((o) => ({ path: `${f.path}/${o.value}`, says: o.label, kind: "one", of: f.path, value: o.value }))
    : [f];
const within = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
export type Waits = Record<string, string>;
export const offered = <T extends { value: string }>(
  options: T[],
  apart: string[],
  waits: Waits,
  now: string,
): [usual: T[], apart: T[]] => [
  options.filter((o) => !apart.includes(o.value)),
  options.filter((o) => apart.includes(o.value) && (o.value === now || !(o.value in waits))),
];
export const change = (f: Field, value: unknown, by: -1 | 1, waits: Waits = {}): unknown => {
  if (f.kind === "one") return f.value;
  if (f.kind === "toggle") return by > 0;
  if (f.kind === "choice") {
    const at = f.options.findIndex((o) => o.value === value),
      free = (o: { value: string }) => !(o.value in waits);
    return (
      (by > 0 ? f.options.slice(at + 1).find(free) : f.options.slice(0, Math.max(0, at)).findLast(free))?.value ??
      (at < 0 ? f.options[0].value : value)
    );
  }
  const at = (Number(value) - f.low) / f.step;
  return within(f.low + (by > 0 ? Math.floor(at + 1e-6) + 1 : Math.ceil(at - 1e-6) - 1) * f.step, f.low, f.high);
};
export const rowsOf = (fields: Field[]): Field[][] =>
  Object.values(
    Object.groupBy(fields, (f) =>
      f.kind === "toggle" && f.path.lastIndexOf("/") > 0 ? f.path.slice(0, f.path.lastIndexOf("/")) : f.path,
    ),
  ).map((row = []) => row);
export const groupsOf = (rows: Field[][], starts: string[]): Field[][][] =>
  rows.reduce<Field[][][]>((groups, row) => {
    if (!groups.length || starts.some((s) => inside(row[0].path, [s]))) groups.push([]);
    groups[groups.length - 1].push(row);
    return groups;
  }, []);
export const aim = (rows: Field[][], path: string, [x, y]: readonly [number, number]): string => {
  const row = rows.findIndex((r) => r.some((f) => f.path === path));
  if (row < 0) return rows[0][0].path;
  const at = rows[row].findIndex((f) => f.path === path),
    next = rows[within(row - y, 0, rows.length - 1)];
  return next[within(y ? 0 : at + x, 0, next.length - 1)].path;
};
export const clock = (hour: number) => {
  const m = Math.round(hour * 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
