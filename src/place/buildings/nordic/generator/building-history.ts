import table from "./data/changes.json" with { type: "json" };
import timber from "./data/timber.json" with { type: "json" };
import type { Style } from "./house-styles.ts";
import type { Layout } from "./js/facade.js";
import { chance } from "./js/lots.js";

type Kind = keyof typeof table.changes;
type Dated<K> = { kind: K; year: number; why: string };
export type Change = Dated<Kind | keyof typeof timber.changes>;
type Around = {
  before: Style | undefined;
  after: Style | undefined;
  busy: boolean;
  wide: number;
  fire: number | null;
};
const MOST = 4;
const REST = 35;
const WIDE = 6.4;
const TALL = 3;
const GABLES = new Set(["facing", "crow", "curved", "parapet"]);
const ORDER = Object.keys(table.changes) as Kind[];
const materialIn = (year: number) => table.materials.find(({ until }) => year < until) ?? table.materials[0];
export const builtIn = (family: string, share: number) => {
  const [from, to] = table.eras[family as keyof typeof table.eras];
  return Math.round(from + (to - from) * share);
};
function causeOf(kind: Kind, style: Style, around: Around, made: Kind[]): boolean {
  const { before, after, busy, wide, fire } = around;
  const later = [before, after].some((one) => one && one.built > style.built);
  switch (kind) {
    case "floor":
      return style.floors >= TALL && !style.low && !style.frame && fire === null;
    case "bricked":
      return made.includes("floor");
    case "boards":
      return fire !== null && GABLES.has(style.gable);
    case "roof":
      return style.gable !== "flat" && !made.includes("boards");
    case "garden":
      return style.gable === "flat";
    case "arch":
      return busy && wide > WIDE;
    case "anchors":
      return later && !style.frame;
    case "balcony":
      return style.floors >= TALL && !style.piece && !style.frame && !style.shutters;
  }
}
export function changesFor(seed: number, style: Style, around: Around): Dated<Kind>[] {
  if (style.calm) return [];
  const roll = (salt: number) => chance(seed, salt);
  const made: Kind[] = [];
  for (const [k, kind] of ORDER.entries()) {
    const sure = kind === "boards" || (kind === "roof" && around.fire !== null);
    if (made.length < MOST && causeOf(kind, style, around, made) && (sure || roll(900 + k) < table.changes[kind].share))
      made.push(kind);
  }
  if (!made.length) made.push(style.gable === "flat" ? "garden" : "roof");
  const start = Math.max(style.built, around.before?.built ?? 0, around.after?.built ?? 0) + REST;
  const room = Math.max(1, table.now - start);
  const gap = room / made.length;
  return made.map((kind, k) => {
    const { why } = table.changes[kind];
    const burnt = (kind === "boards" || kind === "roof") && around.fire !== null;
    const year = Math.round(start + gap * (k + roll(920 + k) * 0.9));
    return {
      kind,
      year: burnt ? Math.max(style.built + 1, around.fire ?? year) : year,
      why: burnt && kind === "roof" ? "The fire next door took the roof." : why[Math.floor(roll(940 + k) * why.length)],
    };
  });
}
function applied(seed: number, style: Style, { kind, year }: Dated<Kind>): Style {
  const roll = (salt: number) => chance(seed, salt);
  const one = <T>(list: readonly T[], salt: number) => list[Math.floor(roll(salt) * list.length)];
  const own = materialIn(year);
  switch (kind) {
    case "floor":
      return { ...style, top: { wall: own.wall as Layout["walls"]["top"], colour: one(own.colours, 960) } };
    case "bricked":
      return {
        ...style,
        bricked: { end: roll(961) < 0.5 ? "first" : "last", level: 1 + Math.floor(roll(962) * (style.floors - 2)) },
      };
    case "boards":
      return { ...style, gable: "facing", boards: one(own.colours, 963) };
    case "roof":
      return { ...style, roofing: "seam", roof: one(table.sheets, 964) };
    case "garden":
      return { ...style, garden: true };
    case "arch":
      return { ...style, arch: true };
    case "anchors":
      return {
        ...style,
        anchors: { kind: one(["x", "s", "bar"] as const, 965), level: 1 + Math.floor(roll(966) * (style.floors - 1)) },
      };
    case "balcony":
      return { ...style, balcony: true };
  }
}
export const folded = (seed: number, style: Style, changes: Dated<Kind>[]): Style =>
  changes
    .toSorted((p, q) => p.year - q.year)
    .reduce<Style>((now, change) => applied(seed, now, change), { ...style, changes });
export const fireIn = (seed: number, row: number, oldest: number) => {
  if (row < 3 || chance(seed, 980) > table.fires) return null;
  const year = Math.round(oldest + REST + chance(seed, 981) * Math.max(1, table.now - oldest - REST));
  return { at: 1 + Math.floor(chance(seed, 982) * (row - 2)), year };
};
