import { array, attribute, float, positionGeometry, uv, varying, vec2, vec3, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";
import { ABOARD, BARE, FACEPAINT, GREY, ILL, WORN } from "./clothes.ts";
import { hiddenCloth, wears } from "./clothing-masks.ts";
import rows from "./wardrobe.json" with { type: "json" };

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;

const ink = (c: string) =>
  vec3(...([1, 3, 5].map((i) => (Number.parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2) as [number, number, number]));
const trousers = array(rows.legs.map(ink));
export const flat = <T>(value: Node<T>) => {
  const out = varying(value);
  out.interpolationType = "flat";
  return out;
};

const dye = (packed: F) =>
  vec3(packed.div(65536).floor(), packed.mod(65536).div(256).floor(), packed.mod(256)).div(255).pow(2.2);

export interface Marks {
  garb: F;
  puff: F;
}
const marked = (): Marks => ({ garb: attribute<"float">("garb", "float"), puff: attribute<"float">("puff", "float") });
export const fitted = (wear: V4, skull: V3, cut: F, fine: boolean, marks = marked) => {
  const { garb, puff } = fine ? { garb: float(0), puff: float(0) } : marks(),
    part = garb.add(0.5).floor(),
    hidden = hiddenCloth(part, wear.w),
    hat = wears(wear.w, WORN.hat),
    scalp = positionGeometry.sub(skull),
    at = uv(),
    hair = garb
      .abs()
      .lessThan(0.5)
      .and(at.x.greaterThan(0.6667))
      .and(at.y.greaterThan(0.5))
      .and(scalp.length().lessThan(0.5)),
    worn = part
      .greaterThan(12.5)
      .and(part.lessThan(14.5))
      .or(part.equal(8).and(wears(wear.w, WORN.gloves).not()))
      .select(float(0), part),
    grey = wears(wear.w, GREY).select(hair.select(float(0.1), float(0.05)), float(0)),
    kind = worn.greaterThan(0.5).select(worn, hair.select(float(0.25), float(0)).add(grey)),
    illness = wear.w.div(ILL).floor().mod(8).div(7),
    leg = wear.w.mod(ILL).div(16).floor(),
    swim = wear.x.lessThan(-0.5).select(wear.y.add(1), float(0)),
    accent = dye(wear.y),
    leather = dye(wear.z),
    coat = worn
      .lessThan(3.5)
      .select(
        dye(wear.x),
        worn
          .lessThan(4.5)
          .select(
            vec3(0.42, 0.33, 0.24),
            worn.lessThan(7.5).select(accent, worn.lessThan(9.5).select(leather, vec3(trousers.element(leg.toInt())))),
          ),
      ),
    captainLeg = cut.equal(26).and(part.equal(10)),
    older = cut
      .greaterThan(8.5)
      .and(part.equal(4).or(part.equal(10)))
      .select(captainLeg.select(dye(wear.x), leather), coat),
    colour = swim.greaterThan(0.5).select(dye(wear.x.negate().sub(1)), older),
    rest = varying(vec4(positionGeometry, puff)),
    flags = wears(wear.w, BARE)
      .select(float(1), float(0))
      .add(hidden.select(float(2), float(0)), wears(wear.w, ABOARD).select(float(4), float(0))),
    hide = cut.greaterThan(7.5).and(cut.lessThan(8.5));
  return {
    garb,
    puff,
    hidden,
    hat,
    hair,
    fit: (p: V3) => hat.select(p, skull.add(p.sub(skull).mul(worn.equal(4).select(float(0), puff).mul(1.5).add(1)))),
    comb: (n: V3) => hair.select(vec3(scalp.x, scalp.y.max(scalp.xz.length().mul(-0.3)), scalp.z).normalize(), n),
    bits: flat(vec4(kind, illness, swim.add(wears(wear.w, FACEPAINT).select(float(4), float(0))), flags)),
    dye: flat(vec4(colour, cut)),
    accent: flat(vec4(accent, leg)),
    position: rest.xyz,
    rest: hide.select(vec2(rest.x, rest.w), vec2(rest.x.abs(), rest.y.div(skull.y))),
  };
};
