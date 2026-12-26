import { z } from "zod";
import { type Store, spot } from "../shell/hand.ts";

export const MOST = 12, AUTO = "auto";
/** What belongs to one game. Achievements, best rounds, comfort and controls belong to the player and outlive it. */
const GAME = ["world", "purse", "worn", "skills", "garage", "life"] as const;
export const save = z.object({ id: z.string().min(1), at: z.number(), place: z.string(), picture: z.string(), money: z.string(), me: spot, kept: z.object({ world: z.string().optional(), purse: z.string().optional(), worn: z.string().optional(), skills: z.string().optional(), garage: z.string().optional(), life: z.string().optional() }) });
export type Save = z.infer<typeof save>;
export const packed = (store: Store, more: Omit<Save, "kept">): Save => ({ ...more, kept: Object.fromEntries(GAME.flatMap((k) => { const v = store.getItem(k); return v === null ? [] : [[k, v]]; })) });
/** Puts a saved game back; what it did not hold goes. */
export const unpacked = (store: Store, { kept }: Pick<Save, "kept">): void => { for (const k of GAME) { const v = kept[k]; if (v === undefined) store.removeItem(k); else store.setItem(k, v); } };
/** The saves of a store, the newest first. One that does not fit any more is left out, and the others stay. */
export const listed = (text: string | null): Save[] => { try { return z.array(z.unknown()).parse(JSON.parse(text ?? "[]")).flatMap((s) => save.safeParse(s).data ?? []).sort((a, b) => b.at - a.at); } catch { return []; } };
export const full = (all: readonly Save[]): boolean => all.filter((s) => s.id !== AUTO).length >= MOST;
/** With one more. The automatic one replaces the one before it; a full shelf takes no other. */
export const added = (all: readonly Save[], one: Save): readonly Save[] => one.id !== AUTO && full(all) ? all : [one, ...all.filter((s) => s.id !== one.id)];
/** A new game keeps only whether the controller may shake, and who he is. */
export const begun = (store: Store): void => {
  const was = z.object({ vibration: z.boolean().optional(), who: z.union([z.string(), z.looseObject({})]).optional() }).catch({}).parse(((): unknown => { try { return JSON.parse(store.getItem("world") ?? "{}"); } catch { return {}; } })());
  unpacked(store, { kept: was.vibration === undefined && was.who === undefined ? {} : { world: JSON.stringify(was) } });
};
