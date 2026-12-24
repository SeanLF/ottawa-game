import { z } from "zod";

const metre = z.number().min(-12000).max(12000), id = z.string().regex(/^[\w-]{1,60}$/), model = z.string().regex(/^[\w./-]{1,80}$/);
export const spot = z.strictObject({ x: metre, y: metre, z: z.number().min(-50).max(900) });
export const thing = z.strictObject({ model, x: metre, y: metre, turn: z.number().default(0), size: z.number().min(0.05).max(20).default(1), world: z.enum(["today", "solarpunk", "both"]).default("both") });
export const wish = z.strictObject({
  text: z.string().trim().min(1).max(2000), at: spot, on: z.enum(["ground", "wall", "roof", "nothing"]),
  eye: z.strictObject({ x: metre, y: metre, look: z.number(), tilt: z.number(), lift: z.number() }),
  world: z.enum(["today", "solarpunk"]), month: z.number().int().min(1).max(12), hour: z.number().min(0).max(24), shot: id.nullable().default(null),
  state: z.enum(["new", "doing", "done"]).default("new"), answer: z.string().max(400).default(""),
});
const leaf = z.union([z.number(), z.string().max(200), z.boolean()]);
export const tune = z.strictObject({ table: z.enum(["traffic", "flow", "months"]), path: z.array(z.union([z.string(), z.number().int()])).min(1).max(8), value: leaf });
const by = z.string().max(40).default("page");
export const change = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("thing"), id, value: thing.nullable(), by }),
  z.strictObject({ kind: z.literal("wish"), id, value: wish.nullable(), by }),
  z.strictObject({ kind: z.literal("tune"), id, value: tune.nullable(), by }),
]);
export type Change = z.infer<typeof change>;
export type Asked = z.input<typeof change>;
export type Thing = z.infer<typeof thing>;
export type Wish = z.infer<typeof wish>;
export type Tune = z.infer<typeof tune>;
export interface City { thing: Record<string, Thing>; wish: Record<string, Wish>; tune: Record<string, Tune> }
export interface Known { models: ReadonlySet<string>; tables: Record<Tune["table"], unknown> }
export const nothing: City = { thing: {}, wish: {}, tune: {} };

export const evolve = (city: City, c: Change): City => {
  const { [c.id]: _, ...rest } = city[c.kind];
  return { ...city, [c.kind]: c.value === null ? rest : { ...rest, [c.id]: c.value } };
};
export const reach = (table: unknown, path: readonly (string | number)[]): unknown =>
  path.reduce<unknown>((at, key) => (at !== null && typeof at === "object" && Object.hasOwn(at, key) ? (at as Record<string | number, unknown>)[key] : undefined), table);
const TIGHT = 0.3;
export const objections = (city: City, c: Change, known: Known): string[] => {
  if (c.value === null) return Object.hasOwn(city[c.kind], c.id) ? [] : [`there is no ${c.kind} called ${c.id}`];
  if (c.kind === "thing") {
    const { model: m, x, y, world } = c.value, near = Object.entries(city.thing).find(([k, t]) => k !== c.id && (t.world === world || t.world === "both" || world === "both") && Math.hypot(t.x - x, t.y - y) < TIGHT);
    return [...(known.models.has(m) ? [] : [`there is no model ${m}`]), ...(near ? [`${near[0]} already stands there`] : [])];
  }
  if (c.kind === "tune") {
    const was = reach(known.tables[c.value.table], c.value.path);
    return was === undefined || typeof was === "object" ? [`${c.value.table} has no value at ${c.value.path.join(".")}`] : typeof was === typeof c.value.value ? [] : [`${c.value.path.join(".")} is a ${typeof was}`];
  }
  return [];
};
export type Verdict = { ok: true; change: Change; city: City } | { ok: false; why: string[] };
export const admit = (city: City, asked: unknown, known: Known): Verdict => {
  const read = change.safeParse(asked);
  if (!read.success) return { ok: false, why: read.error.issues.map((i) => `${i.path.join(".") || "change"}: ${i.message}`) };
  const why = objections(city, read.data, known);
  return why.length ? { ok: false, why } : { ok: true, change: read.data, city: evolve(city, read.data) };
};
export const replay = (lines: readonly string[]): City => lines.reduce<City>((city, line) => {
  if (!line.trim()) return city;
  const { at: _, ...rest } = JSON.parse(line) as Record<string, unknown>;
  const read = change.safeParse(rest);
  return read.success ? evolve(city, read.data) : city;
}, nothing);
