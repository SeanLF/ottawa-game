import { z } from "zod";
import flow from "../traffic/flow.json" with { type: "json" };
import light from "../sky/light.json" with { type: "json" };
import months from "../core/months.json" with { type: "json" };
import traffic from "../traffic/traffic.json" with { type: "json" };

const between = (low: number, high: number) => z.number().min(low).max(high),
  unit = between(0, 1),
  hex = z.string().regex(/^#[0-9a-f]{6}$/);
const chances = z
  .record(z.string(), between(0, 100))
  .refine((row) => Object.values(row).some((n) => n > 0), "one of them must be above 0");
const paints = z.record(hex, between(0, 100));
const drives = {
  accelerate: between(0.2, 8),
  brake: between(0.2, 10),
  gap: between(0.3, 20),
  headway: between(0.2, 8),
  turn: between(1, 20),
};
const year = z.object({ spring: between(0, 2), summer: between(0, 2), autumn: between(0, 2), winter: between(0, 2) }),
  day = z.array(between(0, 100)).length(24),
  tone = z.array(between(0, 2)).length(3);
export const shapes = {
  traffic: z.looseObject({
    cars: z.looseObject({
      ...drives,
      most: between(0, 160).int(),
      rush: between(1, 3),
      room: between(40, 2000),
      kinds: chances,
      paints,
      duty: z.record(z.string(), z.looseObject({ share: between(0, 100) })),
    }),
    bikes: z.looseObject({
      ...drives,
      most: between(0, 80).int(),
      pace: between(1, 15),
      kinds: chances,
      paints,
      old: z.looseObject({ share: unit, kinds: chances, paints }),
    }),
    carts: z.looseObject({
      ...drives,
      most: between(0, 80).int(),
      rush: between(1, 3),
      room: between(40, 2000),
      fast: between(1, 60),
      pace: between(1, 8),
      kinds: chances,
      paints,
    }),
    ploughs: z.looseObject({
      ...drives,
      snow: unit,
      gangs: between(0, 2).int(),
      rank: between(0, 6).int(),
      first: between(10, 300),
      teams: chances,
      stagger: between(8, 60),
      apart: between(4, 40),
      blade: between(1, 8),
      reachOut: between(0, 12),
      pace: between(1, 15),
      kinds: chances,
      paints: chances,
    }),
    lights: z.looseObject({
      main: between(5, 90),
      cross: between(5, 90),
      clear: between(1, 20),
      amber: between(1, 10),
      flash: between(1, 60),
      wave: between(5, 100),
    }),
  }),
  flow: z.looseObject({
    hours: z.looseObject({ cars: day, bikes: day, people: day }),
    seasons: z.looseObject({ cars: year, bikes: year, people: year }),
    days: z.looseObject({
      saturday: z.looseObject({ cars: day, bikes: day, people: day }),
      sunday: z.looseObject({ cars: day, bikes: day, people: day }),
    }),
    places: z.record(z.string(), z.looseObject({ work: day, saturday: day, sunday: day })),
    friday: z.record(z.string(), day),
  }),
  months: z
    .array(
      z.looseObject({
        name: z.string(),
        season: z.enum(["spring", "summer", "autumn", "winter"]),
        snow: unit,
        autumn: unit,
        spring: unit,
        bare: unit,
        lawn: unit,
        beds: unit,
        boxes: unit,
        vines: unit,
        snowing: unit,
        rain: unit,
        cloud: unit,
        mist: unit,
      }),
    )
    .length(12),
  light: z
    .array(
      z.looseObject({
        up: between(-90, 90),
        sun: tone,
        power: between(0, 8),
        top: tone,
        haze: tone,
        sky: tone,
        ground: tone,
        fill: between(0, 4),
        mirror: between(0, 2),
        night: unit,
        exposure: between(0.2, 3),
      }),
    )
    .length(light.length)
    .refine(
      (rows) => rows.every((row, k) => !k || row.up > rows[k - 1].up),
      "the steps must stay in order of the sun's height",
    ),
};
export type Table = keyof typeof shapes;
export type Tables = Record<Table, unknown>;
export const live = { traffic, flow, months, light } satisfies Tables;
export const usual: Tables = structuredClone(live);
export const isTable = (name: string): name is Table => Object.hasOwn(shapes, name);

const INDEX = /^(0|[1-9]\d*)$/;
type Branch = Record<string, unknown>;
const branch = (at: unknown): at is Branch => typeof at === "object" && at !== null;
const step = (at: unknown, key: string): string | null => {
  if (!branch(at)) return null;
  if (Array.isArray(at)) {
    const k =
      branch(at[0]) && "name" in at[0] ? at.findIndex((row) => row.name === key) : INDEX.test(key) ? Number(key) : -1;
    return k >= 0 && k < at.length ? String(k) : null;
  }
  return Object.hasOwn(at, key) ? key : null;
};
export const find = (table: unknown, path: readonly string[]): { holder: Branch; key: string } | null => {
  let at = table,
    found: { holder: Branch; key: string } | null = null;
  for (const name of path) {
    const key = step(at, name);
    if (key === null) return null;
    found = { holder: at as Branch, key };
    at = found.holder[key];
  }
  return found;
};
export const apart = (address: string): [table: string, path: string[]] => {
  const [table, ...path] = address.split(".");
  return [table, path];
};
export const tuned = (table: Table, usually: Tables, tunes: Record<string, { to: number }>): unknown => {
  const out = structuredClone(usually[table]);
  for (const [address, { to }] of Object.entries(tunes)) {
    const [name, path] = apart(address),
      at = name === table ? find(out, path) : null;
    if (at) at.holder[at.key] = to;
  }
  return out;
};
const pour = (into: Branch, from: Branch): void => {
  for (const [key, value] of Object.entries(from))
    if (branch(value)) pour(into[key] as Branch, value);
    else into[key] = value;
};
export const edition = { now: 0 };
export const settle = (tunes: Record<string, { to: number }>): void => {
  edition.now += 1;
  for (const name of Object.keys(live) as Table[])
    pour(live[name] as unknown as Branch, tuned(name, usual, tunes) as Branch);
};
export const idle = (address: string): string | null =>
  address.startsWith("traffic.buses.")
    ? "nothing reads it: buses follow src/transit/rules.json, read once when the page opens"
    : null;
export const addresses = (table: unknown, before = ""): string[] =>
  branch(table)
    ? Object.entries(table).flatMap(([key, value]) =>
        addresses(
          value,
          `${before}.${Array.isArray(table) && branch(value) && typeof value.name === "string" ? value.name : key}`,
        ),
      )
    : typeof table === "number"
      ? [before.slice(1)]
      : [];
