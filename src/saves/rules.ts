import { z } from "zod";
import { type Store, spot } from "../shell/hand.ts";

export const MOST = 12,
  AUTO = "auto",
  NAME = 24;
export const GAME = ["world", "purse", "worn", "skills", "garage", "life", "feats", "discovered"] as const;
const PLUS = ["skills", "worn", "feats", "discovered"] as const;
const id = z.string().min(1),
  at = z.number().min(0).max(8.64e15);
export const oldSave = z.object({
  id,
  at,
  place: z.string(),
  picture: z.string(),
  money: z.string(),
  me: spot,
  kept: z.object(
    Object.fromEntries(GAME.map((k) => [k, z.string().optional()])) as Record<
      (typeof GAME)[number],
      z.ZodOptional<z.ZodString>
    >,
  ),
});
export const save = oldSave.extend({ game: id, from: id.nullable(), auto: z.boolean() });
export const characters = z.array(z.object({ id, name: z.string().max(NAME).default(""), begun: at }));
export const branch = z.object({ game: id, tip: id, from: id.nullable() });
export type Save = z.infer<typeof save>;
export type Character = z.output<typeof characters>[number];
export type Branch = z.infer<typeof branch>;
export interface Shelf {
  all: readonly Save[];
  games: readonly Character[];
  branch: Branch;
}

export const packed = <T extends Omit<z.infer<typeof oldSave>, "kept">>(
  store: Store,
  more: T,
): T & Pick<Save, "kept"> => ({
  ...more,
  kept: Object.fromEntries(
    GAME.flatMap((k) => {
      const v = store.getItem(k);
      return v === null ? [] : [[k, v]];
    }),
  ),
});
/** Puts a saved game back; what it did not hold goes. */
export const unpacked = (store: Store, { kept }: Pick<Save, "kept">): void => {
  for (const k of GAME) {
    const v = kept[k];
    if (v === undefined) store.removeItem(k);
    else store.setItem(k, v);
  }
};
export const read = <T>(text: string | null, shape: z.ZodType<T>): T | undefined => {
  try {
    return shape.safeParse(JSON.parse(text ?? "null")).data;
  } catch {
    return undefined;
  }
};
const newest = (a: { at: number }, b: { at: number }): number => b.at - a.at;
const entries = (text: string | null): unknown[] => read(text, z.array(z.unknown())) ?? [];
/** The saves of a store, the newest first. One that does not fit any more is left out, and the others stay. */
export const listed = (text: string | null): Save[] =>
  entries(text)
    .flatMap((s) => save.safeParse(s).data ?? [])
    .sort(newest);
export const records = ({ all, games, branch }: Shelf) => ({
  saves: JSON.stringify(all),
  games: JSON.stringify(games),
  branch: JSON.stringify(branch),
});
export const root = (game: string, tip: string): Branch => ({ game, tip, from: null });
export const branched = (one: Save, tip: string): Branch => ({
  game: one.game,
  tip: one.auto ? one.id : tip,
  from: one.auto ? one.from : one.id,
});
export const migrated = (store: Pick<Store, "getItem">, first: Character, tip: string): Shelf => {
  const text = store.getItem("saves"),
    games = read(store.getItem("games"), characters),
    active = read(store.getItem("branch"), branch);
  if (games && active && games.some((g) => g.id === active.game)) return { all: listed(text), games, branch: active };
  const all = listed(text);
  if (games) return { all, games: [...games, first], branch: root(first.id, tip) };
  const feats = store.getItem("feats"),
    discovered = store.getItem("discovered");
  const old = entries(text)
    .flatMap((s) => {
      const one = oldSave.safeParse(s).data;
      return one
        ? [
            {
              ...one,
              game: first.id,
              from: null,
              auto: one.id === AUTO,
              kept: { ...one.kept, ...(feats !== null && { feats }), ...(discovered !== null && { discovered }) },
            },
          ]
        : [];
    })
    .sort(newest);
  return { all: old, games: [first], branch: root(first.id, old.some((s) => s.auto) ? AUTO : tip) };
};
export const full = (all: readonly Save[]): boolean => all.filter((s) => !s.auto).length >= MOST;
export const added = (all: readonly Save[], one: Save): readonly Save[] =>
  [one, ...all.filter((s) => s.id !== one.id)].sort(newest);
export const limited = (all: readonly Save[], active: string): Save[] => {
  const sorted = [...all].sort(newest),
    protectedTip = sorted.find((s) => s.auto && s.id === active);
  const counts = new Map<string, number>(),
    pictured = new Set<string>();
  let tips = protectedTip ? 1 : 0;
  if (protectedTip) counts.set(protectedTip.game, 1);
  return sorted.flatMap((s) => {
    if (!s.auto) return [s];
    const n = counts.get(s.game) ?? 0;
    if (s.id !== active) {
      if (tips >= 8 || n >= 3) return [];
      counts.set(s.game, n + 1);
      tips++;
    }
    const picture = pictured.has(s.game) ? "" : s.picture;
    pictured.add(s.game);
    return [picture === s.picture ? s : { ...s, picture }];
  });
};
export const memorial = (all: readonly Save[], before: Save): readonly Save[] => added(all, { ...before, picture: "" });
export const grouped = ({ all, games, branch }: Shelf) =>
  [...games]
    .sort((a, b) => Number(b.id === branch.game) - Number(a.id === branch.game) || b.begun - a.begun)
    .flatMap((who) => {
      const own = all.filter((s) => s.game === who.id),
        [tip, ...tips] = own.filter((s) => s.auto);
      return own.length ? [{ who, tip, manual: own.filter((s) => !s.auto), tips }] : [];
    });
export const begun = (store: Store, plus = false): void => {
  const was = read(
    store.getItem("world"),
    z.object({ vibration: z.boolean().optional(), who: z.union([z.string(), z.looseObject({})]).optional() }),
  );
  const kept: Save["kept"] = {
    feats: '{"met":[]}',
    ...(was && (was.vibration !== undefined || was.who !== undefined) && { world: JSON.stringify(was) }),
  };
  if (plus)
    for (const k of PLUS) {
      const v = store.getItem(k);
      if (v !== null) kept[k] = v;
    }
  unpacked(store, { kept });
};
