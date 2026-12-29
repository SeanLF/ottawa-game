import type { Node } from "three/webgpu";
import { abs, float, Fn, If, mix, sin, vec2, vec3 } from "three/tsl";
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

export const robeAt = Fn(
  ([part, dye, accent, at]: [Node<"float">, Node<"vec3">, Node<"vec4">, Node<"vec2">]) => {
    const x = abs(at.x.sub(0.5)).mul(1.05),
      y = at.y.mul(2),
      white = vec3(0.89, 0.86, 0.78),
      weave = sin(at.x.mul(840))
        .mul(sin(at.y.mul(1700)))
        .mul(0.08)
        .add(0.92),
      red = dye.r.greaterThan(dye.g.mul(2)),
      color = dye.toVar();
    If(part.equal(1), () => {
      const tabs = seamAt(x.sub(0.021), 0.015).mul(y.greaterThan(1.32).and(y.lessThan(1.5)).select(float(1), float(0))),
        facing = seamAt(x.sub(y.mul(-0.019).add(0.094)), 0.026),
        edge = seamAt(y.sub(0.25), 0.019);
      color.assign(mix(color, accent.rgb, red.select(facing.max(edge), float(0))));
      color.assign(mix(color, white, tabs));
      color.mulAssign(float(1).sub(seamAt(x, 0.0025).mul(0.35)));
    })
      .ElseIf(part.equal(2), () => {
        color.assign(mix(color, accent.rgb, red.select(seamAt(y.sub(0.51), 0.065), float(0))));
      })
      .ElseIf(part.equal(5), () => {
        color.assign(accent.rgb.mul(float(1).sub(seamAt(x.sub(0.48), 0.028).mul(0.35))));
      });
    return color.mul(weave);
  },
  { part: "float", dye: "vec3", accent: "vec4", at: "vec2", return: "vec3" },
);
