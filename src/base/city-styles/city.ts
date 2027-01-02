import { z } from "zod";
import neon from "../../place/buildings/cyberpunk/look.json" with { type: "json" };
import type { Factors } from "../../place/buildings/cyberpunk/rules.ts";
import bygone from "../../place/buildings/old-town/look.json" with { type: "json" };
import type { Light } from "../../place/nature/sky/sun-light.ts";
import { type CityId, STYLES } from "../contracts/city.ts";
import { plan } from "../contracts/paving.ts";
import type { Climate } from "../core/calendar.ts";
import type { State } from "../core/world-state-schema.ts";
import cyberpunk from "./cyberpunk.json" with { type: "json" };
import nordic from "./nordic.json" with { type: "json" };
import old from "./old.json" with { type: "json" };
import solarpunk from "./solarpunk.json" with { type: "json" };
import today from "./today.json" with { type: "json" };

export const TODAY = "today",
  SOLAR = "solarpunk";
const STREETS = [TODAY, SOLAR] as const;
const says = z.string().min(1);
const set = z.enum(["today", "own", "none"]);
const sets = z.strictObject({
  ground: set,
  lanes: set,
  kerbs: set,
  walls: set,
  roofs: set,
  fronts: set,
  landmarks: set,
  furniture: set,
  trees: set,
  signs: set,
  lights: set,
  vehicles: set,
  people: set,
  rails: set,
  water: set,
  events: set,
});
export const city = z.strictObject({
  sets,
  like: says.optional(),
  streets: z.enum(STREETS),
  houses: z.enum(["nordic"]).nullable(),
  shown: z.strictObject({ says, symbol: says, about: says.max(90), line: says.max(120) }).nullable(),
  paving: plan.nullable(),
  street: z.enum(["ottawa", "nordic"]),
  scene: z.enum(["neon", "old"]).nullable(),
  year: z.int().nullable(),
  engines: z.boolean(),
  works: z.boolean(),
  escort: z.boolean(),
  goose: z.boolean(),
  cabs: z.boolean(),
  events: z.boolean(),
  open: z.boolean(),
  plazas: z.boolean(),
  gunsFound: says.nullable(),
  police: z.strictObject({ car: z.boolean(), boat: z.boolean() }),
  court: z.tuple([says, says]),
  music: says,
  chase: says,
  paper: z.enum(["till", "billhead", "note", "invoice"]),
  versus: says,
});
export type City = z.infer<typeof city>;
export type Scene = NonNullable<City["scene"]>;
const table = { today, solarpunk, cyberpunk, old, nordic } satisfies Record<CityId, unknown>;
export type Id = CityId;
export const CITIES = Object.fromEntries(Object.entries(table).map(([id, row]) => [id, city.parse(row)])) as Record<
  Id,
  City
>;
export const cityOf = (style: Id): City => CITIES[style];
export const LISTED = STYLES.filter((id) => CITIES[id].shown);
export const LISTING = LISTED.flatMap((id) => {
  const { shown } = CITIES[id];
  return shown ? [{ id, ...shown }] : [];
});
export const pick = <T>(rows: Partial<Record<string, T>>, style: string): T | undefined =>
  rows[style] ?? rows[CITIES[style as Id]?.like ?? ""];
export const among = (list: readonly string[], style: string): boolean =>
  list.includes(style) || list.includes(CITIES[style as Id]?.like ?? "");
export const shows = (style: Id, scene: Scene): boolean => cityOf(style).scene === scene;
export const modern = (style: Id): boolean => cityOf(style).streets === TODAY && cityOf(style).year === null;
export const yearOf = (style: Id, now: Date): number => cityOf(style).year ?? now.getFullYear();
export const atPoint = (style: Id, past: boolean): Id => (past ? "old" : cityOf(style).scene === "old" ? TODAY : style);

export interface Version {
  hour?: number;
  open?: boolean;
  lit?: number[];
  air: Partial<Climate>;
  light: Partial<Omit<Light, "way">>;
  day: number;
  times?: { day: Factors; night: Factors };
  coal?: number;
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
export const openingStyle = (dream: number, style: Id): Id => {
  if (dream) return SOLAR;
  return cityOf(style).streets === SOLAR ? TODAY : style;
};
