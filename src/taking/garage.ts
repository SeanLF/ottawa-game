import { z } from "zod";
import { rows, type Vehicle } from "../player/move.ts";
import traffic from "../traffic.json" with { type: "json" };
import { all } from "../wheel/slots.ts";
import { rides } from "./taking.ts";

/** What he once took is his from then on. One slot of the wheel holds all makes of a sort, and gives him the one he took last. */
const own = z.object({ model: z.string().min(1), paint: z.string() });
export type Own = z.infer<typeof own>;
export type Shelf = Readonly<Record<string, Own>>;
/** The slot that a model makes his, or null for what everybody has anyway. */
export const slotOf = (model: string): string | null => [...all.values()].find((s) => s.found?.includes(model))?.id ?? null;
/** What the store holds. What names no slot any more, or a make that is not in it, is left out. */
export const opened = (text: string | null): Shelf => { try { return Object.fromEntries(Object.entries(z.record(z.string(), z.unknown()).parse(JSON.parse(text ?? "{}"))).flatMap(([id, v]) => { const got = own.safeParse(v).data; return got && slotOf(got.model) === id ? [[id, got]] : []; })); } catch { return {}; } };
/** With one more. `first` says that this slot was not his before. */
export const gained = (has: Shelf, got: Own): { has: Shelf; first: boolean } => { const id = slotOf(got.model); return id === null ? { has, first: false } : { has: { ...has, [id]: got }, first: !(id in has) }; };
/** For whoever has the code that gives everything: the first make of a slot, in its own colour. */
export const firstOf = (id: string): Own | null => { const model = all.get(id)?.found?.[0]; return model ? { model, paint: (traffic.cars.duty as Record<string, { paint: string }>)[model]?.paint ?? rows[rides.takes[model]?.ride as Vehicle]?.paint ?? "" } : null; };
