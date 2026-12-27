// @ts-nocheck
import kinds from "../stone/kinds.json" with { type: "json" };
import { BARK, KINDS, LOW, TILES, TWIGS } from "../green/kinds.ts";

const TILE = 512,
  SIDE = 1024;
const one = (file, colour, flip = true, fine = false) => ({
  id: file.replaceAll("/", "-"),
  colour,
  flip,
  fine,
  pages: [{ file: `${file}.webp` }],
});
/** Every picture that lies packed beside the models. `flip` stands it on its head, as the page would when it unpacks it. The `pages` of a sheet are cut from their files `top` dots from above; `mask` gives them their alpha and `edges` a colour where they are clear; `fine` takes the best and slowest packing, for thin twigs and grass. */
export const LIST = [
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
  one("stone/wall-color", true),
  one("stone/wall-form", false),
  one("models/drawn-murals-1", true),
  one("models/drawn-chalk-6", true),
  one("models/far/near-5", true, false),
  one("models/far/wide-5", true, false),
];
