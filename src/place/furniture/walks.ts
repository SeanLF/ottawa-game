import { Fn, float, fwidth, If, step, vec2, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import glyphs from "./glyphs.json" with { type: "json" };
import { HAND, LENSES, phaseOf, WALK } from "./look.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const rod = (p: V2, [ax, ay, bx, by, r]: readonly number[]): F => {
  const [dx, dy] = [bx - ax, by - ay],
    from = p.sub(vec2(ax, ay)),
    along = from
      .dot(vec2(dx, dy))
      .div(dx * dx + dy * dy)
      .clamp(0, 1);
  return from.sub(vec2(dx, dy).mul(along)).length().sub(r);
};
const drawn = (p: V2, rods: readonly number[][]): F =>
  rods.map((row) => rod(p, row)).reduce((a, b) => a.min(b) as unknown as F);
const digit = (p: V2, n: F): F => {
  const bits = glyphs.digits.reduce<F>(
    (sum, value, k) => sum.add(step(n.sub(k).abs(), 0.5).mul(value)) as unknown as F,
    float(0) as unknown as F,
  );
  return glyphs.strokes
    .map((row, k) => {
      const on = bits
        .div(2 ** k)
        .floor()
        .mod(2);
      return rod(p, row).add(on.oneMinus()) as unknown as F;
    })
    .reduce((a, b) => a.min(b) as unknown as F);
};
export const walkSign = Fn(([who, uv, american, european]: [V4, V2, F, F]) => {
  const at = vec2(uv.x, uv.y.negate()),
    soft = fwidth(uv.x).mul(1.4).add(0.0015).toVar(),
    { signAt, left, blink } = phaseOf(who),
    shows = (d: F): F => d.div(soft).oneMinus().clamp(0, 1) as unknown as F,
    walks = step(1.5, signAt),
    waits = step(signAt, 0.5),
    hurries = walks.add(waits).oneMinus(),
    light = vec3(0).toVar();
  If(american.greaterThan(0.5), () => {
    const side = at.add(vec2(0.088, 0)).mul(0.8),
      man = shows(drawn(side, glyphs.man)).mul(walks),
      hand = shows(drawn(side.add(vec2(0, 0.0096)), glyphs.hand)).mul(waits.add(hurries.mul(blink))),
      count = shows(digit(at.sub(vec2(0.098, 0)), left.mod(10))).mul(hurries);
    light.assign(
      vec3(...WALK)
        .mul(man)
        .add(vec3(...HAND).mul(hand.max(count))),
    );
  }).ElseIf(european.greaterThan(0.5), () => {
    const stand = shows(drawn(at.sub(vec2(0, 0.15)).mul(1.35), glyphs.stand)).mul(waits),
      man = shows(drawn(at.mul(1.35), glyphs.man)).mul(walks.add(hurries.mul(blink))),
      count = shows(digit(at.add(vec2(0, 0.16)).mul(1.15), left.mod(10))).mul(hurries);
    light.assign(
      vec3(...LENSES[0])
        .mul(stand)
        .add(vec3(...LENSES[2]).mul(man))
        .add(vec3(...HAND).mul(count)),
    );
  });
  return light;
}) as unknown as (who: V4, uv: V2, american: F, european: F) => V3;
