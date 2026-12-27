import rows from "./parts.json" with { type: "json" };
import { faced } from "./join.ts";
import { coverOf, type Recipe } from "./recipe.ts";

type Three = [number, number, number];
/** What was measured in the pictures of one person: the colours of cheek, hand and hair, how light hair, strands, beard and the cloth of top and trousers are, the colour along the cut round the neck against the cheek (of the head above it, of the face alone, of the neck below it), and the round of the head. */
interface Measured {
  skin: string;
  hand: string;
  hair: string;
  strands: number | null;
  beard: number | null /** The scarf or the cap that comes with this hair. */;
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
  ink: Three /** How light the cloth was before. */;
  was: number;
}
/** Everything the painter has to know about his colours. */
export interface Inks {
  hers: boolean /** The one skin he has all over. */;
  skin: Three /** The skin of the pictures of face, hair and top, and of the hands of top and trousers, which all become that one. */;
  cheeks: [Three, Three, Three];
  palms: [Three, Three] /** The colour that was picked for the hair, and the one it has in its picture. */;
  hair: Three | null;
  locks: Three;
  hairWas: number;
  strandsWere: number;
  beardWas: number;
  top: Dye | null;
  trousers: Dye | null /** The cloth on his head: 0 none, 1 where hair would be, 2 beside it, 3 where loose strands would be. */;
  covers: 0 | 1 | 2 | 3;
  cloth: Dye | null;
  brown: boolean /** The white of the eyes is lit as the skin round it, or it glows in a dark face. */;
  eyes: number /** How much lighter the neck of the top has to be, all round, to meet the head. */;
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
/** Whose beard he has: none, or a person of the library. */
export const beardOf = (r: Recipe): string | null =>
  r.beard !== "own" ? r.beard : rows.beards.includes(r.face) ? r.face : null;
/** Whose eyes he has. One man's picture has them elsewhere. */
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
