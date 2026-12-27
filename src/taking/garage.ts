import { z } from "zod";
import { rows, type Vehicle } from "../player/move.ts";
import traffic from "../traffic/traffic.json" with { type: "json" };
import { all } from "../wheel/slots.ts";
import { makeOf } from "./makes.ts";
import { rides } from "./taking.ts";

/** What he once took is his from then on. One slot of the wheel holds all makes of a sort, and gives him the last one of its list: the one he took or chose last. */
const own = z.object({
  model: z.string().min(1),
  paint: z.string(),
  /** The house whose valet keeps it for him, until he takes it again. */ kept: z.string().optional(),
});
export type Own = z.infer<typeof own>;
export type Shelf = Readonly<Record<string, readonly Own[]>>;
/** So many of one sort, then the one he has not used for longest goes. */
const MOST = 24;
export const same = (a: Own, b: Own): boolean => a.model === b.model && a.paint.toLowerCase() === b.paint.toLowerCase();
/** The slot that a model makes his, or null for what everybody has anyway. */
export const slotOf = (model: string): string | null =>
  [...all.values()].find((s) => s.found?.includes(model))?.id ?? null;
/** What the store holds. Once it was a single one of a sort. What names no slot any more, or a make that is not in it, is left out. */
export const opened = (text: string | null): Shelf => {
  try {
    return Object.fromEntries(
      Object.entries(z.record(z.string(), z.unknown()).parse(JSON.parse(text ?? "{}"))).flatMap(([id, v]) => {
        const all = (Array.isArray(v) ? v : [v]).flatMap((one: unknown) => {
          const got = own.safeParse(one).data;
          return got && slotOf(got.model) === id ? [got] : [];
        });
        return all.length ? [[id, all]] : [];
      }),
    );
  } catch {
    return {};
  }
};
/** With one more, or with one that he had already at the end of its list. `first` says that he did not have it before. */
export const gained = (has: Shelf, got: Own): { has: Shelf; first: boolean } => {
  const id = slotOf(got.model);
  if (id === null) return { has, first: false };
  const others = (has[id] ?? []).filter((one) => !same(one, got));
  return { has: { ...has, [id]: [...others, got].slice(-MOST) }, first: others.length === (has[id]?.length ?? 0) };
};
/** The one that the valet of a house keeps for him. */
export const keptAt = (has: Shelf, house: string): Own | null =>
  Object.values(has)
    .flat()
    .find((one) => one.kept === house) ?? null;
/** Without one that he sold. */
export const lost = (has: Shelf, one: Own): Shelf => {
  const id = slotOf(one.model) ?? "",
    { [id]: all = [], ...others } = has,
    left = all.filter((o) => !same(o, one));
  return left.length === all.length ? has : left.length ? { ...has, [id]: left } : others;
};
const PLANES: Readonly<Record<string, string>> = {
  jet: "Airliner",
  turboprop: "Propeller plane",
  "small plane": "Small plane",
  "police helicopter": "Police helicopter",
  helicopter: "Helicopter",
  "air ambulance": "Air ambulance",
};
/** What one of them is called when he has several of a sort. */
export const calledOf = ({ model, paint }: Own): string | null => makeOf(model, paint)?.name ?? PLANES[model] ?? null;
/** The picture of a make that looks different from its slot. */
export const pictureIdOf = ({ model, paint }: Own): string =>
  `make-${model === "police-suv" && paint.toLowerCase() === "#f3f5f7" ? "police-white" : model.replaceAll(" ", "-")}`;
/** For whoever has the code that gives everything: the first make of a slot, in its own colour. */
export const firstOf = (id: string): Own | null => {
  const model = all.get(id)?.found?.[0];
  return model
    ? {
        model,
        paint:
          (traffic.cars.duty as Record<string, { paint: string }>)[model]?.paint ??
          rows[rides.takes[model]?.ride as Vehicle]?.paint ??
          "",
      }
    : null;
};
