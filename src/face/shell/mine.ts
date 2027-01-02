import { z } from "zod";

const KEY = "sent notes",
  MOST = 50,
  YEAR = 365 * 86400e3;
const mine = z.object({
  id: z.uuid(),
  at: z.number(),
  text: z.string(),
  place: z.string(),
  way: z.string().startsWith("/?"),
});
export type Mine = z.infer<typeof mine>;
export const kept = (all: readonly Mine[], now: number): readonly Mine[] =>
  [...new Map(all.filter((n) => now - n.at < YEAR).map((n) => [n.id, n])).values()]
    .sort((a, b) => b.at - a.at)
    .slice(0, MOST);
export const listed = (text: string | null, now: number): readonly Mine[] => {
  try {
    return kept(
      z
        .array(z.unknown())
        .parse(JSON.parse(text ?? "[]"))
        .flatMap((n) => mine.safeParse(n).data ?? []),
      now,
    );
  } catch {
    return [];
  }
};
let all: readonly Mine[] | null = null;
const ears = new Set<() => void>(),
  get = (): readonly Mine[] => (all ??= listed(localStorage.getItem(KEY), Date.now()));
const write = (next: readonly Mine[]): void => {
  all = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (e) {
    console.warn("no room for the list of notes", String(e));
  }
  ears.forEach((f) => {
    f();
  });
};
export const sent = {
  get,
  on: (f: () => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
  add: (note: Mine): void => write(kept([note, ...get()], Date.now())),
  drop: async (id: string): Promise<boolean> => {
    const r = await fetch("/tell", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id }),
      signal: AbortSignal.timeout(10_000),
    }).catch((e: unknown) => {
      console.warn("the answer from the server did not arrive", String(e));
      return null;
    });
    if (!r?.ok) return false;
    write(get().filter((n) => n.id !== id));
    return true;
  },
};
