import { z } from "zod";
import { STYLES } from "../core/state.ts";
import { apart, find, idle, isTable, shapes, type Tables, tuned } from "./tables.ts";

const metre = z.number().min(-32768).max(32768),
  id = z.string().regex(/^[\w-]{1,60}$/),
  model = z.string().regex(/^[\w./-]{1,80}$/),
  worlds = ["today", "solarpunk"] as const;
export const oneLine = (s: string): string => s.replace(/[\u0000-\u001f\u007f-\u009f]+/g, " "),
  wordsOnly = (s: string): string => s.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]+/g, " ");
export const styles = ["brick", "house", "glass", "concrete", "row", "stone"] as const;
const thing = z.strictObject({
  model,
  x: metre,
  y: metre,
  turn: z.number().min(-7).max(7).default(0),
  size: z.number().min(0.05).max(20).default(1),
  world: z.enum([...worlds, "both"]).default("both"),
});
const wish = z.strictObject({
  text: z.string().overwrite(wordsOnly).trim().min(1).max(2000),
  x: metre,
  y: metre,
  z: z.number().min(-50).max(900),
  on: z.enum(["ground", "wall", "roof", "nothing"]),
  building: z.number().int().nullable().default(null),
  thing: id.nullable().default(null),
  street: z.string().overwrite(oneLine).max(120).default(""),
  what: z.string().overwrite(oneLine).max(200).default(""),
  eye: z.strictObject({
    x: metre,
    y: metre,
    look: z.number(),
    tilt: z.number(),
    lift: z.number(),
    indoors: z.number().nullable().default(null),
  }),
  world: z.enum(worlds),
  /** Which of the four cities it was; older notes do not know. */ style: z.enum(STYLES).optional(),
  month: z.number().int().min(1).max(12),
  hour: z.number().min(0).max(24),
  shot: id.nullable().default(null),
  state: z.enum(["new", "doing", "done", "seen"]).default("new"),
  answer: z.string().overwrite(wordsOnly).max(400).default(""),
});
const tune = z.strictObject({ to: z.number() });
const building = z.strictObject({
  hidden: z.boolean().default(false),
  style: z.enum(styles).nullable().default(null),
  colour: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i, "a colour like #b5673c")
    .nullable()
    .default(null),
  name: z.string().overwrite(oneLine).trim().max(80).default(""),
});
const fault = z.strictObject({
  says: z.string().overwrite(oneLine).trim().min(1).max(300),
  at: z.string().overwrite(oneLine).max(300).default(""),
});
export const kinds = { thing, wish, tune, building, fault };
const by = z.string().overwrite(oneLine).max(40).default("page");
export const change = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("thing"), id, value: thing.nullable(), by }),
  z.strictObject({ kind: z.literal("wish"), id, value: wish.nullable(), by }),
  z.strictObject({
    kind: z.literal("tune"),
    id: z
      .string()
      .regex(/^[\w#-]+(\.[\w# -]+)+$/, "an address like traffic.cars.most")
      .max(120),
    value: tune.nullable(),
    by,
  }),
  z.strictObject({
    kind: z.literal("building"),
    id: z.string().regex(/^-?\d{1,15}$/, "the number of a building"),
    value: building.nullable(),
    by,
  }),
  z.strictObject({ kind: z.literal("fault"), id, value: fault.nullable(), by }),
]);
export type Change = z.infer<typeof change>;
export type Asked = z.input<typeof change>;
export type Kind = Change["kind"];
export type Thing = z.infer<typeof thing>;
export type Wish = z.infer<typeof wish>;
export type Building = z.infer<typeof building>;
export interface City {
  thing: Record<string, Thing>;
  wish: Record<string, Wish>;
  tune: Record<string, z.infer<typeof tune>>;
  building: Record<string, Building>;
  fault: Record<string, z.infer<typeof fault>>;
}
export interface Known {
  models: ReadonlySet<string>;
  tables: Tables;
}
export const enough = (text: string): boolean => (text.match(/\p{L}/gu)?.length ?? 0) >= 3;
export const nothing: City = { thing: {}, wish: {}, tune: {}, building: {}, fault: {} };

export const evolve = (city: City, c: Change): City => {
  const { [c.id]: _, ...rest } = city[c.kind];
  return { ...city, [c.kind]: c.value === null ? rest : { ...rest, [c.id]: c.value } };
};
const TIGHT = 0.3,
  NEXT: Record<Wish["state"], readonly Wish["state"][]> = {
    new: ["new", "doing", "done"],
    doing: ["new", "doing", "done"],
    done: ["doing", "done", "seen"],
    seen: ["seen", "doing"],
  };
const objections = (city: City, c: Change, known: Known): string[] => {
  if (c.value === null) return Object.hasOwn(city[c.kind], c.id) ? [] : [`there is no ${c.kind} called ${c.id}`];
  if (c.kind === "thing") {
    const { model: m, x, y, world } = c.value,
      near = Object.entries(city.thing).find(
        ([k, t]) =>
          k !== c.id &&
          (t.world === world || t.world === "both" || world === "both") &&
          Math.hypot(t.x - x, t.y - y) < TIGHT,
      );
    return [
      ...(known.models.has(m) ? [] : [`there is no model ${m}`]),
      ...(near ? [`${near[0]} already stands there`] : []),
    ];
  }
  if (c.kind === "wish") {
    const was = Object.hasOwn(city.wish, c.id) ? city.wish[c.id] : null,
      { state, answer, text } = c.value;
    if (!was)
      return [
        ...(state === "new" ? [] : ["a wish starts as new"]),
        ...(enough(text) ? [] : ["a wish has three letters or more"]),
      ];
    return [
      ...(NEXT[was.state].includes(state) ? [] : [`a wish that is ${was.state} cannot become ${state}`]),
      ...(was.text === text ? [] : ["the words of a wish do not change"]),
      ...(state === "done" && !answer ? ["done needs an answer"] : []),
    ];
  }
  if (c.kind === "tune") {
    const [table, path] = apart(c.id);
    if (!isTable(table)) return [`there is no table ${table}`];
    const at = find(known.tables[table], path),
      was = at?.holder[at.key];
    if (was === undefined || (typeof was === "object" && was !== null)) return [`there is no value ${c.id}`];
    const unread = idle(c.id);
    if (unread) return [`${c.id} does nothing: ${unread}`];
    if (typeof was !== "number") return [`${c.id} is a word; only numbers change while the page is open`];
    const read = shapes[table].safeParse(tuned(table, known.tables, { ...city.tune, [c.id]: c.value }));
    return read.success ? [] : read.error.issues.map((i) => `${c.id}: ${i.message}`);
  }
  return [];
};
export type Verdict = { ok: true; change: Change; city: City } | { ok: false; why: string[] };
export const admit = (city: City, asked: unknown, known: Known): Verdict => {
  const read = change.safeParse(asked);
  if (!read.success)
    return { ok: false, why: read.error.issues.map((i) => `${i.path.join(".") || "change"}: ${i.message}`) };
  const why = objections(city, read.data, known);
  return why.length ? { ok: false, why } : { ok: true, change: read.data, city: evolve(city, read.data) };
};
const parsed = (line: string): unknown => {
  try {
    const { at: _, ...rest } = JSON.parse(line);
    return rest;
  } catch {
    return null;
  }
};
export const replay = (lines: readonly string[]): City =>
  lines.reduce<City>((city, line) => {
    const read = change.safeParse(parsed(line));
    return read.success ? evolve(city, read.data) : city;
  }, nothing);
