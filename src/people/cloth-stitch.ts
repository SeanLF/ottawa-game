import type { Node } from "three/webgpu";

import {
  fwidth,
  max,
  abs,
  smoothstep,
  sub,
  Fn,
  If,
  vec3,
  dot,
  clamp,
  mix,
  mul,
  Loop,
  Break,
  fract,
  select,
  vec2,
  array,
  bool,
} from "three/tsl";

export const seamAt = Fn(
  ([d, w]: [Node<"float">, Node<"float">]) => {
    const e = max(fwidth(d), 0.0006);
    return sub(1.0, smoothstep(w.sub(e), w.add(e), abs(d)));
  },
  { d: "float", w: "float", return: "float" },
);
export const hideOf = Fn(
  ([vGarb, vDye, vRest, vIll, c]: [Node<"float">, Node<"vec3">, Node<"vec2">, Node<"float">, Node<"vec3">]) => {
    const result = vec3().toVar();
    Loop(1, () => {
      If(vGarb.greaterThan(7.5), () => {
        result.assign(c.mul(1.6));
        Break();
      });
      const light = dot(c, vec3(0.3, 0.59, 0.11));
      If(vGarb.greaterThan(4.5), () => {
        result.assign(vDye.mul(clamp(light.div(0.0075), 0.45, 2.0)));
        Break();
      });
      const coat = vDye.mul(mix(1.0, clamp(light.div(0.0125), 0.4, 1.7), 0.75)).toVar();
      coat.assign(mix(coat, coat.mul(0.3), mul(0.75, smoothstep(1.68, 1.84, vRest.x))));
      result.assign(mix(coat, vec3(0.01, 0.008, 0.007), vIll.mul(smoothstep(0.25, 0.8, vRest.y))));
    });
    return result;
  },
  { vGarb: "float", vDye: "vec3", vRest: "vec2", vIll: "float", c: "vec3", return: "vec3" },
);
export const quiltAt = Fn(
  ([vGarb, uCut, at]: [Node<"float">, Node<"float">, Node<"vec2">]) => {
    return select(
      vGarb.lessThan(2.5).and(uCut.greaterThan(0.5)).and(uCut.lessThan(1.5)),
      abs(fract(at.y.mul(2.0).div(0.068)).sub(0.5)).mul(2.0),
      -1.0,
    );
  },
  { vGarb: "float", uCut: "float", at: "vec2", return: "float" },
);
const LEAF = array([
  vec2(0.0, 2.0),
  vec2(2.0, 5.0),
  vec2(4.0, 5.0),
  vec2(2.37, 9.9),
  vec2(5.79, 6.0),
  vec2(6.79, 7.73),
  vec2(10.39, 7.96),
  vec2(8.79, 11.19),
  vec2(9.79, 13.0),
  vec2(4.0, 16.0),
  vec2(5.0, 18.0),
  vec2(1.0, 17.25),
  vec2(1.0, 21.0),
  vec2(0.0, 21.0),
]);
export const leafAt = Fn(
  ([pInput]: [Node<"vec2">]) => {
    const p = pInput.toVar();
    const result = bool().toVar();
    Loop(1, () => {
      p.x.assign(abs(p.x));
      If(p.x.greaterThan(10.4).or(p.y.lessThan(2.0)).or(p.y.greaterThan(21.0)), () => {
        result.assign(false);
        Break();
      });
      const odd = bool(false).toVar();
      Loop(14, ({ i: k }) => {
        const a = LEAF.element(k),
          b = LEAF.element(k.add(1).mod(14));
        If(
          a.y
            .greaterThan(p.y)
            .xor(b.y.greaterThan(p.y))
            .and(p.x.lessThan(b.x.sub(a.x).mul(p.y.sub(a.y)).div(b.y.sub(a.y)).add(a.x))),
          () => {
            odd.assign(odd.not());
          },
        );
      });
      result.assign(odd);
    });
    return result;
  },
  { p: "vec2", return: "bool" },
);
export const pocketsAt = Fn(
  ([x, y]: [Node<"float">, Node<"float">]) => {
    const up = vec2(abs(x).sub(0.098), y.sub(1.262)),
      low = vec2(abs(x).sub(0.105), y.sub(0.915));
    const box = max(abs(up.x).sub(0.052), abs(up.y).sub(0.062)),
      wide = max(abs(low.x).sub(0.066), abs(low.y).sub(0.075));
    return sub(1.0, mul(0.45, max(seamAt(box, 0.0016), seamAt(wide, 0.0016))))
      .sub(
        mul(
          0.4,
          select(
            box.lessThan(0.0),
            max(
              seamAt(up.y.sub(0.028).add(mul(0.1, abs(up.x))), 0.0016),
              select(up.y.lessThan(0.02), seamAt(up.x, 0.0014), 0.0),
            ),
            0.0,
          ),
        ),
      )
      .sub(mul(0.4, select(wide.lessThan(0.0), seamAt(low.y.sub(0.045), 0.0016), 0.0)));
  },
  { x: "float", y: "float", return: "float" },
);
