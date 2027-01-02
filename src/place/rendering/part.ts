import looks from "../buildings/landmarks/looks.json" with { type: "json" };
import table from "./openings.json" with { type: "json" };

export interface Opening {
  every: number;
  storey?: number;
  half: number;
  share: number;
  sill: number;
  head: number;
  cells: number;
  top?: "round" | "pointed";
  trim?: number;
  glass?: number;
  finish?: string;
  first?: number;
  shop?: number;
  fin?: number;
  spandrel?: number;
  band?: number;
}

export const FINISHES = ["paint", "metal", "boards", "ashlar", "brick", "copper"] as const;
export type Finish = (typeof FINISHES)[number];
const RULES: Readonly<Record<string, Finish>> = {
  brick: "brick",
  ashlar: "ashlar",
  granite: "ashlar",
  masonry: "ashlar",
  rubble: "ashlar",
  boards: "boards",
  concrete: "paint",
  render: "paint",
  metal: "metal",
  steel: "metal",
  silver: "metal",
  bronze: "metal",
  copper: "copper",
  slate: "paint",
};
export const STEPS = (looks as { steps: number }).steps;
export const LOOKS: readonly string[] = looks.looks;
export const STYLES = 8;
const ROWS = table.looks as Readonly<Record<string, Opening>>,
  MADE: readonly Finish[] = ["ashlar", "brick", "boards", "ashlar"],
  BY_MADE = ["hall", "belfry", "rows", "arches", "slits", "ribbons", "masonry"],
  STONY = ["windowed", "storeys", "strip", "lancet", "arch", "court", "terrace"];
const splitOf = (id: number): { name: string; style: number } => ({
  name: LOOKS[Math.floor(id / STYLES)] ?? "",
  style: id % STYLES,
});
export const SURFACE_DEFAULT = { wear: 1, roofLight: 0.115 };
export const SURFACES: ReadonlyMap<number, Partial<typeof SURFACE_DEFAULT>> = new Map(
  Object.entries(looks.surface).map(([look, options]) => {
    const [name, style = "0"] = look.split(":");
    return [LOOKS.indexOf(name) * STYLES + Number(style), options];
  }),
);
export const surfaceOf = (id: number) => ({ ...SURFACE_DEFAULT, ...SURFACES.get(id) });
export const CITY = LOOKS.length * STYLES;
export const CHOICE = 4;
const CITY_ROWS: readonly Opening[] = table.city.flatMap((kind) => kind.rows as Opening[]);
export const ROWS_IN_ALL = CITY + CITY_ROWS.length;
export const single = ({ every, glass }: Opening): boolean => every >= 999 || glass === 1;
export const TONES: readonly (readonly number[])[] = FINISHES.flatMap((f) => table.tones[f]);
export const rowOf = (id: number): Opening | undefined => {
  if (id >= CITY) return CITY_ROWS[id - CITY];
  const { name, style } = splitOf(id),
    base = BY_MADE.includes(name) ? style - (style % 4) : style;
  return ROWS[`${name}:${base}`] ?? ROWS[name];
};
export const rowOfLook = (look: string): Opening | undefined => {
  const [name, style = "0"] = look.split(":"),
    n = Number(style),
    base = BY_MADE.includes(name) ? n - (n % 4) : n;
  return ROWS[`${name}:${base}`] ?? ROWS[name];
};
export const columns = (
  long: number,
  { every, half, share }: Pick<Opening, "every" | "half" | "share">,
): [number, number][] => {
  const n = Math.max(1, Math.floor(long / every + 0.4)),
    wide = long / n,
    h = Math.min(half, wide * share);
  return Array.from({ length: n }, (_, k) => {
    const mid = (k + 0.5) * wide;
    return [mid - h, mid + h];
  });
};
export const finishOf = (id: number): Finish => {
  if (id >= CITY) return FINISHES.find((f) => f === CITY_ROWS[id - CITY]?.finish) ?? "paint";
  const { name, style } = splitOf(id);
  if (BY_MADE.includes(name)) return MADE[style % 4];
  return STONY.includes(name) ? "ashlar" : (RULES[name] ?? "paint");
};
export const finishAt = (alpha: number): Finish => finishOf(Math.round(alpha * STEPS * STYLES));
