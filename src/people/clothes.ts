import heads from "./heads.json" with { type: "json" };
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
] as const;
export const SERGE: Wear = [0x9e1218, 0x8a6b45, 0x4a2a18, WORN.hat + WORN.gloves + WORN.boots + 16];
const { chill, deep, needs, pieces, coats, accents, leather, legs } = table,
  people: Record<string, Row> = table.people;
export const toss = (seed: number, k: number): number => {
  const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
const one = (of: Record<string, number>, at: number): number => {
  const all = Object.entries(of);
  let left = at * all.reduce((a, [, n]) => a + n, 0);
  return Number.parseInt((all.find(([, n]) => (left -= n) <= 0) ?? all[0])[0].slice(1), 16);
};
const attire: Readonly<Record<string, Row | undefined>> = table.attire;
export const rowOf = (id: string): Row => people[id] ?? attire[id.split("-")[1]] ?? { cut: "parka" };
export const chillOf = (month: number, snow: number): number =>
  snow > deep ? 1 : chill[Math.min(11, Math.max(0, Math.round(month) - 1))];
export const coated = (row: Row, cold: number): boolean => cold >= (row.light ? needs.light : needs.warm);
export const wearOf = (row: Row, cold: number, seed: number): Wear => {
  const on = (piece: keyof typeof WORN, k: number) => {
    const [from, to] = pieces[piece];
    return coated(row, cold) &&
      (row as unknown as Record<string, boolean | undefined>)[piece] !== false &&
      ((piece === "boots" && row.bare) || toss(seed, k) < (cold - from) / (to - from))
      ? WORN[piece]
      : 0;
  };
  return [
    one(coats, toss(seed, 1)),
    one(accents, toss(seed, 2)),
    one(leather, toss(seed, 3)),
    on("hat", 4) + on("scarf", 5) + on("gloves", 6) + on("boots", 7) + 16 * Math.floor(toss(seed, 8) * legs.length),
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
    lower = one(hers ? older.gowns : older.lowers, toss(seed, 2)),
    matched = hers && toss(seed, 6) < older.matched,
    wraps = hers && !own?.shawled ? 0 : (cold - from) / (to - from);
  return [
    matched ? lower : one(hers && !winter ? older.blouses : older.coats, toss(seed, 1)),
    one(older.wraps, toss(seed, 3)),
    lower,
    (own?.hat === false ? 0 : WORN.hat) +
      (toss(seed, 5) < wraps ? WORN.scarf : 0) +
      (winter && toss(seed, 7) < older.gloves + cold * 0.4 ? WORN.gloves : 0) +
      WORN.boots +
      16 * Math.floor(toss(seed, 8) * older.hats.length),
  ];
};
export const received = (id: string, [coat, wrap, lower, on]: Wear): Wear => [
  coat,
  wrap,
  lower,
  once[id]?.cut ? on & ~WORN.hat : on,
];
export const indoors = ([coat, accent, trousers, on]: Wear, seed: number): Wear => [
  coat,
  accent,
  trousers,
  on & ~(WORN.gloves | (toss(seed, 9) < 0.55 ? WORN.hat : 0) | (toss(seed, 10) < 0.5 ? WORN.scarf : 0)),
];
export const swimsuit = (colour: number, whole: boolean): Wear => [-1 - colour, whole ? 1 : 0, 0, 0];
export const tee = (colour: number, leafed: boolean, painted: boolean): Wear => [
  -1 - colour,
  2 + (leafed ? 1 : 0) + (painted ? 2 : 0),
  0,
  0,
];
export const captain = (colour: number): Wear => [-1 - colour, 7, 0, 0];
export const ILL = 128,
  GREY = 1024,
  BARE = 2048,
  ABOARD = 4096;
const AGED_MODEL = "old";
export const rimOf = (id: string, model: string): number =>
  model.includes(AGED_MODEL)
    ? (table.olden.people as Record<string, { hat?: string | false } | undefined>)[id]?.hat === "bonnet"
      ? 2
      : 1
    : model === "" || model.includes("coat")
      ? 0
      : (table.suits as Record<string, { row: { hat: string | false } } | undefined>)[model]?.row.hat === "helmet"
        ? 3
        : 1;
export const LEAFED = `const vec2 LEAF[14] = vec2[14](vec2(0.00, 2.00), vec2(2.00, 5.00), vec2(4.00, 5.00), vec2(2.37, 9.90), vec2(5.79, 6.00), vec2(6.79, 7.73), vec2(10.39, 7.96), vec2(8.79, 11.19), vec2(9.79, 13.00), vec2(4.00, 16.00), vec2(5.00, 18.00), vec2(1.00, 17.25), vec2(1.00, 21.00), vec2(0.00, 21.00));
bool leafAt(vec2 p) { p.x = abs(p.x); if (p.x > 10.4 || p.y < 2.0 || p.y > 21.0) return false; bool odd = false; for (int k = 0; k < 14; k++) { vec2 a = LEAF[k], b = LEAF[k == 13 ? 0 : k + 1]; if ((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) odd = !odd; } return odd; }`;
export const PALE = `vec3 paler(vec3 c) { float wide = c.r - c.b, hue = (c.g - c.b) / max(wide, 0.0001), much = ${heads.paler.toFixed(3)} * smoothstep(0.02, 0.14, hue) * (1.0 - smoothstep(0.45, 0.7, hue)) * smoothstep(0.25, 0.5, wide / max(c.r, 0.001)); vec3 to = c * exp2(much * vec3(0.0, 0.35, 1.0)); const vec3 L = vec3(0.2126, 0.7152, 0.0722); return to * dot(c, L) / max(dot(to, L), 0.0001); }`;
