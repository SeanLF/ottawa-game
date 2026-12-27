import { z } from "zod";
import type { Climate } from "../core/calendar";
import type { Light } from "../sky/light";
import { plan } from "../paving/plan.ts";
import type { Factors } from "../neon/rules";
import neon from "../neon/look.json" with { type: "json" };
import bygone from "../old/look.json" with { type: "json" };
import type { State } from "../core/state";
import nordic from "./nordic.json" with { type: "json" };
import cyberpunk from "./cyberpunk.json" with { type: "json" };
import old from "./old.json" with { type: "json" };
import solarpunk from "./solarpunk.json" with { type: "json" };
import today from "./today.json" with { type: "json" };

export const TODAY = "today",
  SOLAR = "solarpunk";
const STREETS = [TODAY, SOLAR] as const;
const says = z.string().min(1);
export const city = z.strictObject({
  /** A city whose rows it takes wherever a table has none of its own. */ like: says.optional(),
  streets: z.enum(STREETS),
  /** The generator that rebuilds its houses; null keeps those of Ottawa. */ houses: z.enum(["nordic"]).nullable(),
  /** Can be turned to and chosen; one that is not is reached by its address only. */ listed: z.boolean(),
  paving: plan.nullable(),
  /** The set of its traffic lights and street signs. */ street: z.enum(["ottawa", "nordic"]),
  scene: z.enum(["neon", "old"]).nullable(),
  /** The year it is; null is now. */ year: z.int().nullable(),
  engines: z.boolean(),
  works: z.boolean(),
  escort: z.boolean(),
  goose: z.boolean(),
  cabs: z.boolean(),
  events: z.boolean(),
  /** Its bars and houses are open as they are today. */ open: z.boolean(),
  plazas: z.boolean(),
  /** Whose guns turn up while the zombies are loose. */ gunsFound: says.nullable(),
  police: z.strictObject({ car: z.boolean(), boat: z.boolean() }),
  /** Who hears him, and who hears what is worse. */ court: z.tuple([says, says]),
  music: says,
  chase: says,
  paper: z.enum(["till", "billhead", "note", "invoice"]),
  versus: says,
});
export type City = z.infer<typeof city>;
export type Scene = NonNullable<City["scene"]>;
const table = { today, solarpunk, cyberpunk, old, nordic };
export type Id = keyof typeof table;
export const STYLES = Object.keys(table) as [Id, ...Id[]];
export const CITIES = Object.fromEntries(Object.entries(table).map(([id, row]) => [id, city.parse(row)])) as Record<
  Id,
  City
>;
export const cityOf = (style: Id): City => CITIES[style];
/** The cities he can turn through. */
export const LISTED = STYLES.filter((id) => CITIES[id].listed);
/** The row of a table that is keyed by city: its own, else that of the city it is like. */
export const pick = <T>(rows: Partial<Record<string, T>>, style: string): T | undefined =>
  rows[style] ?? rows[CITIES[style as Id]?.like ?? ""];
/** Is a city on a list of cities, itself or by the city it is like? */
export const among = (list: readonly string[], style: string): boolean =>
  list.includes(style) || list.includes(CITIES[style as Id]?.like ?? "");
export const shows = (style: Id, scene: Scene): boolean => cityOf(style).scene === scene;
/** A city of today, on the streets as they are. */
export const modern = (style: Id): boolean => cityOf(style).streets === TODAY && cityOf(style).year === null;
export const yearOf = (style: Id, now: Date): number => cityOf(style).year ?? now.getFullYear();
/** The city at a point where the 1890s stand or not, while the wave runs through. */
export const atPoint = (style: Id, past: boolean): Id => (past ? "old" : cityOf(style).scene === "old" ? TODAY : style);

/** One version of the city as a row: what differs from Today, over which it lies. The blocks, houses, traffic and people stay those of Today. */
export interface Version {
  /** Without an hour of its own the clock goes on. */ hour?: number;
  open?: boolean;
  lit?: number[];
  air: Partial<Climate>;
  light: Partial<Omit<Light, "way">>;
  day: number /** Factors on the light of Today by day and by night, for a version whose sun keeps its course. */;
  times?: { day: Factors; night: Factors } /** How much smoke hangs in the air, 0 to 1. */;
  coal?: number /** Which share of the lit windows of Today is lit, in offices and in homes. */;
  windows?: number[];
  wet?: number;
  haze?: number;
}
export const LOOKS: Record<Scene, Version> = { neon: neon as unknown as Version, old: bygone };
export const versionOf = (style: Id): Version | null => {
  const scene = CITIES[style]?.scene;
  return scene ? LOOKS[scene] : null;
};
let kept: Pick<State, "hour" | "now"> | null = null;
/** What the clock does when he comes into a version with an hour of its own, and when he leaves it: his own hour comes back, unless he chose another one meanwhile. */
export const clockFor = (
  now: Pick<State, "style" | "hour" | "now">,
  old: Pick<State, "style">,
): Partial<State> | null => {
  const into = versionOf(now.style)?.hour,
    from = versionOf(old.style)?.hour;
  if (into !== undefined && from === undefined) {
    kept = { hour: now.hour, now: now.now };
    return { hour: into };
  }
  const back = from !== undefined && into === undefined && now.hour === from ? (kept ?? { now: true }) : null;
  if (into === undefined) kept = null;
  return back;
};
