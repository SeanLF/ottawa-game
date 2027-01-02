import type { House, Style } from "./house-styles.ts";
import type { Layout } from "./js/facade.js";

const DEEPEST = 13.5;
const HIGHEST = 7.6;
const LOWEST = 2.9;
const SHOP = 0.75;
const CAP = { flat: 0.9, other: 0.28 };
function roofOver(b: Layout, style: Style): Layout["roof"] {
  const { gable, pitch, roofing } = style;
  const base = { ...b.roof, roofing, teeth: 1 };
  const jut = style.jut * (style.floors - 1);
  if (gable === "flat") return { ...base, kind: "flat", rise: 0.8, overhang: 0.5, roofing: "gravel" };
  if (gable === "deep" || (gable === "eaves" && b.depth > DEEPEST))
    return { ...base, kind: "mansard", rise: Math.min(3.4, Math.min(b.width, b.depth) * 0.45), overhang: 0.3 };
  const facing = gable !== "eaves";
  const rise = Math.min(style.low ? LOWEST : HIGHEST, ((facing ? b.width : b.depth) / 2) * pitch);
  return { ...base, kind: facing ? "facing" : "gable", rise, overhang: 0.32 + jut };
}
export function dressed(b: Layout, style: Style | undefined): House {
  if (!style) return b;
  const { wall, trim, floors, ground, storey } = style;
  const cap = style.gable === "flat" ? CAP.flat : CAP.other;
  const least = Math.min(...b.sides.map(({ bay }) => bay));
  const width = Math.min(1.25, least * (style.shutters ? Math.min(0.48, style.window.share) : style.window.share));
  const height = Math.min(storey - 0.85, width * style.window.tall);
  return {
    ...b,
    style: { ...style, lean: style.lean ?? Math.abs(b.seed % 2) },
    ...{ floors, ground, storey, eaves: ground + (floors - 1) * storey + cap },
    roof: roofOver(b, style),
    topper: { x: 0, z: 0, width: 0, depth: 0, height: 0, masonry: false },
    window: { ...b.window, width, height, sill: storey - height - 0.42, rhythm: "even", bars: style.window.bars },
    shop: { ...b.shop, band: Math.min(ground - 0.2, b.shop.head + SHOP) },
    blind: { side: 0, bay: style.bricked?.end === "last" ? b.sides[0].bays - 1 : 0, storey: style.bricked?.level ?? 0 },
    walls: { body: b.walls.body, base: style.base?.wall ?? b.walls.body, top: style.top?.wall ?? b.walls.body },
    colours: {
      ...b.colours,
      wall,
      base: style.base?.colour ?? wall,
      top: style.top?.colour ?? wall,
      trim,
      roof: style.gable === "flat" ? "#8f8a80" : style.roof,
    },
    detail: {
      ...b.detail,
      lintel: style.surround === "none" && b.walls.body === "brick" ? "arch" : "flat",
      cap: style.family === "ottawa" || style.gable === "deep" ? "brackets" : "dentils",
      quoins: style.surround === "blocks" && style.gable !== "crow",
      courses: style.courses === "each",
      patch: false,
      attic: false,
    },
  };
}
