import { chance } from "../core/chance.ts";
import table from "./wardrobe.json" with { type: "json" };

export interface Row {
  cut: string;
  light?: boolean;
  trousers?: boolean;
  hat?: boolean;
  scarf?: boolean;
  boots?: boolean;
  bare?: boolean;
  spared?: boolean;
}
export type Wear = readonly [coat: number, accent: number, leather: number, pieces: number];
export const WORN = { hat: 1, scarf: 2, gloves: 4, boots: 8 } as const;
export const CUTS = [
  "parka",
  "puffer",
  "wool",
  "serge",
  "guard",
  "dress",
  "duty",
  "hill",
  "hide",
  "sack",
  "work",
  "frock",
  "ulster",
  "reefer",
  "bodice",
  "mantle",
  "suit",
  "bright",
  "vest",
  "hockey",
  "turnout",
  "tactical",
  "band",
  "field",
  "stripes",
  "tee",
  "captain",
  "robe",
] as const;
export const SERGE: Wear = [0x9e1218, 0x8a6b45, 0x4a2a18, WORN.hat + WORN.gloves + WORN.boots + 16];
const { chill, deep, needs, pieces, coats, accents, leather, legs } = table,
  people: Record<string, Row> = table.people;
const one = (of: Record<string, number>, at: number): number => {
  const all = Object.entries(of);
  let left = at * all.reduce((a, [, n]) => a + n, 0);
  return Number.parseInt((all.find(([, n]) => (left -= n) <= 0) ?? all[0])[0].slice(1), 16);
};
const attire: Readonly<Record<string, Row | undefined>> = table.attire;
const ownCoats = table.suits as unknown as Record<
    string,
    | {
        coat?: {
          cut: string;
          coat: string;
          second: string;
          leather: string;
          on: (keyof typeof WORN)[];
          facePaint?: boolean;
        };
      }
    | undefined
  >,
  inkOf = (colour: string): number => Number.parseInt(colour.slice(1), 16);
export const coatOf = (suit: string): { cut: string; wear: Wear } | null => {
  const own = ownCoats[suit]?.coat;
  if (!own) return null;
  return {
    cut: own.cut,
    wear: [
      inkOf(own.coat),
      inkOf(own.second),
      inkOf(own.leather),
      own.on.reduce((sum, piece) => sum + WORN[piece], own.facePaint ? FACEPAINT : 0),
    ],
  };
};
export const rowOf = (id: string): Row => people[id] ?? attire[id.split("-")[1]] ?? { cut: "parka" };
export const chillOf = (month: number, snow: number): number =>
  snow > deep ? 1 : chill[Math.min(11, Math.max(0, Math.round(month) - 1))];
export const coated = (row: Row, cold: number): boolean => cold >= (row.light ? needs.light : needs.warm);
export const wearOf = (row: Row, cold: number, seed: number): Wear => {
  const on = (piece: keyof typeof WORN, k: number) => {
    const [from, to] = pieces[piece];
    return coated(row, cold) &&
      (row as unknown as Record<string, boolean | undefined>)[piece] !== false &&
      ((piece === "boots" && row.bare) || chance(seed, k) < (cold - from) / (to - from))
      ? WORN[piece]
      : 0;
  };
  return [
    one(coats, chance(seed, 1)),
    one(accents, chance(seed, 2)),
    one(leather, chance(seed, 3)),
    on("hat", 4) + on("scarf", 5) + on("gloves", 6) + on("boots", 7) + 16 * Math.floor(chance(seed, 8) * legs.length),
  ];
};
const older = table.olden,
  once = older.people as Record<string, { cut?: string; cold?: string; hat: string | false; shawled?: boolean }>;
export const olden = (id: string, row: Row, cold: number): { model: "old-3" | "old-4"; cut: string } => {
  const own = once[id],
    winter = coated(row, cold);
  return { model: winter ? "old-4" : "old-3", cut: (winter ? (own?.cold ?? "mantle") : own?.cut) ?? "bodice" };
};
export const oldWear = (id: string, row: Row, cold: number, seed: number): Wear => {
  const own = once[id],
    hers = !own?.cut,
    winter = coated(row, cold),
    [from, to] = hers ? older.shawl : older.muffler,
    lower = one(hers ? older.gowns : older.lowers, chance(seed, 2)),
    matched = hers && chance(seed, 6) < older.matched,
    wraps = hers && !own?.shawled ? 0 : (cold - from) / (to - from);
  return [
    matched ? lower : one(hers && !winter ? older.blouses : older.coats, chance(seed, 1)),
    one(older.wraps, chance(seed, 3)),
    lower,
    (own?.hat === false ? 0 : WORN.hat) +
      (chance(seed, 5) < wraps ? WORN.scarf : 0) +
      (winter && chance(seed, 7) < older.gloves + cold * 0.4 ? WORN.gloves : 0) +
      WORN.boots +
      16 * Math.floor(chance(seed, 8) * older.hats.length),
  ];
};
export const received = (id: string, [coat, wrap, lower, on]: Wear): Wear => [
  coat,
  wrap,
  lower,
  once[id]?.cut ? on & ~WORN.hat : on,
];
export const indoors = ([coat, accent, trousers, on]: Wear, _seed = 0): Wear => [
  coat,
  accent,
  trousers,
  on & ~(WORN.hat | WORN.scarf | WORN.gloves),
];
export const robed = ([coat, accent, trousers, on]: Wear): Wear => [
  coat,
  accent,
  trousers,
  on & ~(WORN.hat | WORN.scarf),
];
export const swimsuit = (colour: number, whole: boolean): Wear => [-1 - colour, whole ? 1 : 0, 0, 0];
export const tee = (colour: number, leafed: boolean, painted: boolean): Wear => [
  colour,
  leafed ? ((colour & 0xff00) > 0xaa00 ? 0xc4141c : 0xf4eee3) : colour,
  0x282631,
  WORN.boots + (painted ? FACEPAINT : 0),
];
export const ILL = 128,
  GREY = 1024,
  BARE = 2048,
  ABOARD = 4096,
  FACEPAINT = 8192;
const AGED_MODEL = "old";
export const rimOf = (id: string, model: string): number => {
  if (model.includes(AGED_MODEL))
    return (table.olden.people as Record<string, { hat?: string | false } | undefined>)[id]?.hat === "bonnet" ? 2 : 1;
  if (model === "" || model.includes("coat")) return 0;
  const hat = (table.suits as Record<string, { row: { hat: string | false } } | undefined>)[model]?.row.hat;
  return hat === "helmet" ? 3 : hat === "knit" ? 0 : 1;
};
