import { z } from "zod";
import { closed, joined, opened } from "../purse/rules.ts";
import stored from "./stored.json" with { type: "json" };

export const MOST = 4e6,
  HERE = "last here";
const LIFE = 60000,
  HELD = 8,
  NOTES = "unsent notes",
  DRAFT = "note for later",
  PURSE = "purse",
  WORN = "worn",
  number = z.number(),
  words = z.string().optional();
const kept = z.strictObject({
  world: words,
  controls: words,
  guide: words,
  stats: words,
  veil: words,
  [NOTES]: words,
  [DRAFT]: words,
  [PURSE]: words,
  [WORN]: words,
  "under him": words,
});
export const spot = z.strictObject({
  x: number,
  y: number,
  look: number,
  tilt: number,
  lift: number,
  dream: number,
  indoors: number.nullable(),
});
const bundle = z.strictObject({ v: z.literal(1), here: number, me: spot, kept });
const notes = z.array(z.looseObject({ id: z.string() }));
export type Bundle = z.infer<typeof bundle>;
export type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** Older pages still bring a veil, which nothing reads any more. */
export const TRAVELS = stored.filter((r) => r.hand).map((r) => r.key as keyof typeof kept.shape);

export const read = (text: string): Bundle | null => {
  if (new TextEncoder().encode(text).length > MOST) return null;
  try {
    return bundle.safeParse(JSON.parse(text)).data ?? null;
  } catch {
    return null;
  }
};
export const pack = (store: Store, me: Bundle["me"]): string | null => {
  const text = JSON.stringify({
    v: 1,
    here: Number(store.getItem(HERE)),
    me,
    kept: Object.fromEntries(TRAVELS.map((k) => [k, store.getItem(k) ?? undefined])),
  });
  return read(text) && text;
};
const notesOf = (text: string | null | undefined) => {
  try {
    return notes.parse(JSON.parse(text ?? "[]"));
  } catch {
    return [];
  }
};
export const unpack = (store: Store, { here, kept: theirs }: Bundle): void => {
  const put = (k: string, v: string | undefined): void => {
    if (v === undefined) store.removeItem(k);
    else store.setItem(k, v);
  };
  const all = new Map([...notesOf(store.getItem(NOTES)), ...notesOf(theirs[NOTES])].map((n) => [n.id, n]));
  put(NOTES, all.size ? JSON.stringify([...all.values()]) : undefined);
  if (store.getItem(PURSE) ?? theirs[PURSE])
    put(PURSE, closed(joined(opened(store.getItem(PURSE)), opened(theirs[PURSE]))));
  if (here >= Number(store.getItem(HERE)))
    for (const k of TRAVELS) {
      if (k !== NOTES && k !== PURSE) put(k, theirs[k]);
    }
  else if (!store.getItem(DRAFT)) put(DRAFT, theirs[DRAFT]);
};

export const cloakroom = (now: () => number, name: () => string) => {
  const hung = new Map<string, { text: string; until: number }>();
  const sweep = (): void => {
    for (const [id, { until }] of hung) if (until <= now()) hung.delete(id);
  };
  return {
    sweep,
    give: (text: string): string => {
      sweep();
      if (hung.size >= HELD) hung.delete([...hung.keys()][0]);
      const id = name();
      hung.set(id, { text, until: now() + LIFE });
      return id;
    },
    take: (id: string): string | null => {
      sweep();
      const text = hung.get(id)?.text ?? null;
      hung.delete(id);
      return text;
    },
  };
};
