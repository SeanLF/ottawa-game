import type { Node } from "three/webgpu";
import { abs, float, Fn, If, mix, sin, vec2 } from "three/tsl";
import { leafAt, seamAt } from "./cloth-stitch.ts";

export const festiveAt = Fn(
  ([part, dye, accent, cut, at]: [Node<"float">, Node<"vec3">, Node<"vec4">, Node<"float">, Node<"vec2">]) => {
    const captain = cut.greaterThan(25.5),
      x = at.x.sub(0.5).mul(1.05),
      y = at.y.mul(2),
      weave = sin(at.x.mul(760))
        .mul(sin(at.y.mul(1500)))
        .mul(0.05)
        .add(0.95),
      color = dye.toVar();
    If(part.equal(1), () => {
      const leaf = leafAt(vec2(x.mul(92), float(11.5).sub(y.sub(1.23).mul(92))));
      const belt = seamAt(y.sub(0.925), 0.025);
      color.assign(mix(color, accent.rgb, captain.select(belt, float(0))));
      color.assign(leaf.select(accent.rgb, color));
      color.mulAssign(float(1).sub(seamAt(y.sub(0.94), 0.003).mul(0.25)));
    })
      .ElseIf(part.equal(10), () => {
        const side = abs(at.x.sub(0.25)).min(abs(at.x.sub(0.75)));
        color.assign(mix(color, accent.rgb, captain.select(seamAt(side, 0.035), float(0))));
      })
      .ElseIf(part.equal(8).or(part.equal(9)), () => {
        color.mulAssign(y.lessThan(0.03).select(float(0.75), float(1)));
      });
    return color.mul(weave);
  },
  { part: "float", dye: "vec3", accent: "vec4", cut: "float", at: "vec2", return: "vec3" },
);
