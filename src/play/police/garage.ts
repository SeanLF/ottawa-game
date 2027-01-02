import { z } from "zod";
import { all } from "../../interface/command-wheel/slots.ts";
import traffic from "../../life/traffic/traffic.json" with { type: "json" };
import { rows, type Vehicle } from "../player/move.ts";
import { makeOf } from "./car-makes.ts";
import { savedPaint } from "./paint.ts";
import { rides } from "./vehicle-theft.ts";

const own = z.object({
  model: z.string().min(1),
  paint: savedPaint,
  kept: z.string().optional(),
});
export type Own = z.infer<typeof own>;
export type Shelf = Readonly<Record<string, readonly Own[]>>;
const MOST = 24;
export const same = (a: Own, b: Own): boolean => a.model === b.model && a.paint.toLowerCase() === b.paint.toLowerCase();
export const slotOf = (model: string): string | null =>
  [...all.values()].find((s) => s.found?.includes(model))?.id ?? null;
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
export const gained = (has: Shelf, got: Own): { has: Shelf; first: boolean } => {
  const id = slotOf(got.model);
  if (id === null) return { has, first: false };
  const others = (has[id] ?? []).filter((one) => !same(one, got));
  return { has: { ...has, [id]: [...others, got].slice(-MOST) }, first: others.length === (has[id]?.length ?? 0) };
};
export const keptAt = (has: Shelf, house: string): Own | null =>
  Object.values(has)
    .flat()
    .find((one) => one.kept === house) ?? null;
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
export const calledOf = ({ model, paint }: Own): string | null => makeOf(model, paint)?.name ?? PLANES[model] ?? null;
export const pictureIdOf = ({ model, paint }: Own): string =>
  `make-${model === "police-suv" && paint.toLowerCase() === "#f3f5f7" ? "police-white" : model.replaceAll(" ", "-")}`;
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
