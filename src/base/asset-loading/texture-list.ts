import kinds from "../../place/ground/stone-paving/kinds.json" with { type: "json" };
import { BARK, KINDS, LOW, TILES, TWIGS } from "../../place/nature/plants/tree-kinds.ts";
import { cards } from "./cards.ts";

interface PackedPage {
  file: string;
  mask?: string;
  top?: number;
}
export interface PackedRow {
  id: string;
  colour: boolean;
  size?: number;
  fine?: boolean;
  flip?: boolean;
  edges?: boolean;
  tall?: number;
  squeeze?: number;
  cuts?: number[];
  beside?: boolean;
  pages: PackedPage[];
}
const TILE = 512,
  SIDE = 1024;
const one = (file: string, colour: boolean, flip = true, fine = false) => ({
  id: file.replaceAll("/", "-"),
  colour,
  flip,
  fine,
  pages: [{ file: `${file}.webp` }],
});
export const LIST: PackedRow[] = [
  { id: "trees-page", colour: true, size: SIDE, pages: KINDS.map((k) => ({ file: `trees/${k}-page.webp` })) },
  {
    id: "trees-way",
    colour: false,
    fine: true,
    size: SIDE,
    pages: KINDS.map((k) => ({ file: `trees/${k}-way.webp`, mask: `trees/${k}-winter.webp` })),
  },
  {
    id: "leaf-tiles",
    colour: true,
    fine: true,
    size: TILE,
    edges: true,
    pages: [
      ...TILES.map((_, k) => ({ file: "trees/leaves.webp", top: k * TILE })),
      ...TWIGS.map((k) => ({ file: `trees/${k}-leaf.webp` })),
    ],
  },
  {
    id: "stone-color",
    colour: true,
    size: SIDE,
    pages: kinds.map((_, k) => ({ file: "stone/color.webp", top: k * SIDE })),
  },
  {
    id: "stone-form",
    colour: false,
    size: SIDE,
    pages: kinds.map((_, k) => ({ file: "stone/form.webp", top: k * SIDE })),
  },
  {
    id: "low-cards",
    colour: true,
    fine: true,
    size: SIDE,
    tall: TILE,
    pages: LOW.map((k) => ({ file: `low/${k}-cards.webp` })),
  },
  one("trees/twigs", false),
  ...KINDS.flatMap((k) => [one(`trees/${k}-leaf`, true, true, true), one(`trees/${k}-clump`, true, true, true)]),
  ...[...new Set(Object.values(BARK))].flatMap((k) => [
    one(`trees/bark-${k}-color`, true),
    one(`trees/bark-${k}-normal`, false),
  ]),
  ...LOW.map((k) => one(`low/${k}-page`, true, false, true)),
  ...[...cards.packed, ...cards.beside].map((card) => ({
    ...one(`trees/${card}`, true, false),
    cuts: Object.values(cards.cuts),
    beside: cards.beside.includes(card),
  })),
  one("stone/wall-color", true),
  one("stone/wall-form", false),
  one("models/drawn-murals-1", true),
  one("models/drawn-chalk-6", true),
  one("models/far/near-5", true, false),
  one("models/far/wide-5", true, false),
];
