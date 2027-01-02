import { coverOf, type Recipe } from "./appearance-recipe.ts";
import { faced } from "./mesh-joining.ts";
import rows from "./parts.json" with { type: "json" };

type Three = [number, number, number];
interface Measured {
  skin: string;
  hand: string;
  hair: string;
  strands: number | null;
  beard: number | null;
  cloth?: string;
  top: string | false;
  low: string | false;
  refs: [number | null, number | null];
  over: Three[];
  front: Three[];
  under: Three[];
  skull: { at: Three; size: Three };
}
export type Table = Record<string, Measured>;
const LIGHT = [0.3, 0.59, 0.11],
  MOST = 2,
  linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const inkOf = (hex: string): Three =>
  [1, 3, 5].map((k) => linear(Number.parseInt(hex.slice(k, k + 2), 16) / 255)) as Three;
const light = (c: Three): number => c.reduce((n, v, k) => n + v * LIGHT[k], 0);
interface Dye {
  ink: Three;
  was: number;
}
export interface Inks {
  hers: boolean;
  skin: Three;
  cheeks: [Three, Three, Three];
  palms: [Three, Three];
  hair: Three | null;
  locks: Three;
  hairWas: number;
  strandsWere: number;
  beardWas: number;
  top: Dye | null;
  trousers: Dye | null;
  covers: 0 | 1 | 2 | 3;
  cloth: Dye | null;
  brown: boolean;
  eyes: number;
  meets: Three[];
}
const COLUMNS = rows.columns,
  POWER = 0.92,
  cutAt = (hers: boolean, u: number): number => {
    const t = Math.min(1, Math.max(0, (1 - 2 * Math.abs(u - 0.5) - 0.12) / 0.3));
    return rows.cut[hers ? 0 : 1] + rows.cut[2] * t * t * (3 - 2 * t);
  };
const meeting = (hers: boolean, face: Measured, hair: Measured, top: Measured): Three[] =>
  Array.from({ length: COLUMNS }, (_, k) => {
    const u = (k + 0.5) / COLUMNS,
      own = faced(u, cutAt(hers, u));
    return ([0, 1, 2] as const).map((q) =>
      Math.min(
        MOST,
        Math.max(
          1 / MOST,
          ((hair.over[k][q] * (1 - own) + face.front[k][q] * own) / Math.max(top.under[k][q], 0.05)) ** POWER,
        ),
      ),
    ) as Three;
  });
export const beardOf = (r: Recipe): string | null =>
  r.beard !== "own" ? r.beard : rows.beards.includes(r.face) ? r.face : null;
export const irisOf = (r: Recipe): string =>
  r.eyes !== "own" ? rows.eyes[r.eyes] : rows.irisless.includes(r.face) ? rows.eyes.brown : r.face;
export const inksOf = (r: Recipe, table: Table): Inks => {
  const [face, hair, top, trousers] = [r.face, r.hair, r.top, r.trousers].map((id) => table[id]),
    hers = r.body === "woman",
    beard = beardOf(r),
    cover = coverOf(r.hair),
    dye = (colour: Recipe["topColour"], was: number | null): Dye | null =>
      colour === "own" || !was ? null : { ink: inkOf(rows.colours[colour]), was };
  const eyes =
    0.9 *
    Math.min(
      1.1,
      Math.max(
        0.6,
        (light(inkOf(r.skin === "own" ? face.skin : rows.skins[r.skin])) / light(inkOf(table[irisOf(r)].skin))) ** 0.25,
      ),
    );
  return {
    eyes,
    hers,
    skin: inkOf(r.skin === "own" ? face.skin : rows.skins[r.skin]),
    cheeks: [inkOf(face.skin), inkOf(hair.skin), inkOf(top.skin)],
    palms: [inkOf(top.hand), inkOf(trousers.hand)],
    covers: cover === "all" ? 1 : !cover ? 0 : hair.strands ? 3 : 2,
    cloth: dye(r.wrapColour, hair.cloth ? light(inkOf(hair.cloth)) : null),
    hair: r.hairColour === "own" ? null : inkOf(rows.hairColours[r.hairColour]),
    locks: inkOf(hair.hair),
    hairWas: light(inkOf(hair.hair)),
    strandsWere: hair.strands ?? 0,
    beardWas: beard ? (table[beard].beard ?? 0) : 0,
    top: dye(r.topColour, top.refs[0]),
    trousers: dye(r.trousersColour, trousers.refs[1]),
    brown: r.eyes === "brown",
    meets: meeting(hers, face, hair, top),
  };
};
