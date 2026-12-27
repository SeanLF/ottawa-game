import { z } from "zod";
import { drive } from "../player/drive.ts";
import { parked, STEP, type Wheels } from "../player/move.ts";
import raw from "./makes.json" with { type: "json" };

const number = z.number().positive(),
  make = z.strictObject({
    name: z.string().min(1),
    runs: z.enum(["electric", "hybrid", "gas", "diesel"]),
    launch: number,
    power: number,
    top: number,
    worth: number.int(),
  });
export type Make = z.infer<typeof make>;
const { why: _, ...shapes } = raw;
export const table = z
  .record(
    z.string(),
    z.record(z.string().regex(/^(#[0-9a-f]{6}|\*)$/), make).refine((all) => "*" in all),
  )
  .parse(shapes) as Record<string, Record<string, Make>>;
/** What a car is, or undefined for all that has no make: trucks, buses, bikes. */
export const makeOf = (model: string, paint: string): Make | undefined =>
  table[model]?.[paint.toLowerCase()] ?? table[model]?.["*"];
const rows = new Map<string, Wheels>();
/** The row of a car with the engine of its make. The same object each time, because others remember what they made of it. */
export const made = (row: Wheels, model: string, paint: string): Wheels => {
  const own = makeOf(model, paint);
  if (!own || !row.engine) return row;
  const key = `${model} ${own.name}`,
    had = rows.get(key);
  if (had) return had;
  const { launch, power, top } = own,
    one: Wheels = { ...row, engine: { ...row.engine, launch, power, top } };
  rows.set(key, one);
  return one;
};
const KMH100 = 100 / 3.6,
  LEVEL = { slope: 0, most: 0 },
  FULL = { ahead: 1, side: 0, go: 1, brake: 0, hurry: true, look: 0 };
/** Seconds to 100 km/h, driven with the same numbers that he drives with. */
export const hundred = (row: Wheels): number => {
  const m = parked();
  let t = 0;
  while (row.engine && m.vx < KMH100 && t < 60) {
    drive(row.engine, m, FULL, LEVEL, STEP);
    t += STEP;
  }
  return Math.round(t * 10) / 10;
};
const RUNS: Record<Make["runs"], string> = { electric: "Electric", hybrid: "Hybrid", gas: "Gas", diesel: "Diesel" };
export const lineOf = (own: Make, seconds: number): string =>
  `${RUNS[own.runs]} · 0–100 in ${seconds.toFixed(1)} s · $${own.worth.toLocaleString("en-CA")}`;
const USUAL = 38000;
/** A dent in a dear car costs more, in an old one less. */
export const dear = (model: string, paint: string): number => {
  const own = makeOf(model, paint);
  return own ? Math.min(3, Math.max(0.35, Math.sqrt(own.worth / USUAL))) : 1;
};
