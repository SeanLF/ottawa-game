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
  mix,
  mul,
  Loop,
  Break,
  fract,
  vec2,
  sin,
  add,
  mod,
  length,
  min,
  floor,
} from "three/tsl";
import { leafAt, pocketsAt, seamAt } from "./cloth-stitch.ts";
export const sergeAt = Fn(
  ([vGarb, vDye, at]: [Node<"float">, Node<"vec3">, Node<"vec2">]) => {
    const NAVY = vec3(0.012, 0.017, 0.052),
      GOLD = vec3(0.72, 0.38, 0.012),
      BRASS = vec3(0.58, 0.36, 0.07),
      HIDE = vec3(0.1, 0.032, 0.009);
    const c = vDye.toVar();
    const x = at.x.sub(0.5).mul(1.05),
      y = at.y.mul(2.0),
      weave = add(0.95, mul(0.05, sin(at.x.mul(900.0))).mul(sin(at.y.mul(1700.0)))).toVar();
    If(vGarb.lessThan(1.5), () => {
      c.mulAssign(sub(1.0, mul(0.5, seamAt(x.sub(0.018), 0.0016))));
      c.mulAssign(pocketsAt(x, y));
      const up = vec2(abs(x).sub(0.098), y.sub(1.262));
      const knob = length(vec2(x, mod(y.sub(0.862), 0.088).sub(0.044)));
      If(y.greaterThan(0.862).and(y.lessThan(1.48)), () => {
        c.assign(mix(BRASS, c, smoothstep(0.0075, 0.0095, knob)));
      });
      c.assign(mix(BRASS, c, smoothstep(0.0055, 0.0075, length(up.sub(vec2(0.0, 0.012))))));
      const strap = max(
          abs(abs(at.x.sub(0.5)).sub(0.25))
            .mul(1.05)
            .sub(0.034),
          sub(1.4, y),
        ),
        collar = sub(1.505, y);
      const e = max(fwidth(y), 0.001);
      c.assign(mix(c, NAVY, sub(1.0, smoothstep(e.negate(), e, min(strap, collar)))));
      If(collar.lessThan(0.0), () => {
        c.assign(mix(BRASS, c, smoothstep(0.008, 0.011, length(vec2(abs(x).sub(0.045), y.sub(1.53))))));
      });
    })
      .ElseIf(vGarb.greaterThan(2.5).and(vGarb.lessThan(3.5)), () => {
        c.assign(HIDE);
        If(at.y.lessThan(0.1).and(abs(x).lessThan(0.03)), () => {
          c.assign(
            mix(
              c,
              BRASS,
              sub(1.0, smoothstep(0.004, 0.006, abs(max(abs(x).sub(0.019), abs(at.y.mul(2.0)).sub(0.019))))),
            ),
          );
        });
      })
      .ElseIf(vGarb.greaterThan(5.5).and(vGarb.lessThan(6.5)), () => {
        const band = smoothstep(0.302, 0.306, at.y).sub(smoothstep(0.4, 0.405, at.y));
        c.assign(mix(c, HIDE.mul(0.7), band));
        If(leafAt(vec2(at.x.sub(0.5).mul(380.0), sub(21.0, at.y.sub(0.43).mul(95.0)))), () => {
          c.assign(BRASS);
        });
      })
      .ElseIf(vGarb.greaterThan(7.5).and(vGarb.lessThan(8.5)), () => {
        c.assign(vec3(0.155, 0.066, 0.024));
      })
      .ElseIf(vGarb.greaterThan(8.5).and(vGarb.lessThan(9.5)), () => {
        c.mulAssign(add(0.55, mul(0.45, smoothstep(0.0, 0.03, at.y))));
        weave.assign(1.0);
      })
      .ElseIf(vGarb.greaterThan(9.5).and(vGarb.lessThan(10.5)), () => {
        const e = max(fwidth(at.x), 0.002);
        c.assign(mix(GOLD, NAVY, smoothstep(sub(0.055, e), add(0.055, e), abs(at.x.sub(0.25)))));
      });
    return c.mul(weave);
  },
  { vGarb: "float", vDye: "vec3", at: "vec2", return: "vec3" },
);
const NIGHT = vec3(0.01, 0.014, 0.04),
  WHITE = vec3(0.78, 0.77, 0.74),
  BUTTON = vec3(0.66, 0.43, 0.1);
export const beltAt = Fn(
  ([at]: [Node<"vec2">]) => {
    const p = abs(vec2(at.x.sub(0.5).mul(1.05), at.y.mul(2.0).sub(1.0)));
    const box = max(p.x.sub(0.031), p.y.sub(0.023)),
      e = max(fwidth(at.y.mul(2.0)), 0.001);
    return mix(
      WHITE,
      BUTTON.mul(sub(1.0, mul(0.45, seamAt(box.add(0.005), 0.0015)))),
      sub(1.0, smoothstep(e.negate(), e, box)),
    );
  },
  { at: "vec2", return: "vec3" },
);
export const grainAt = Fn(
  ([at]: [Node<"vec2">]) => {
    return fract(sin(dot(floor(at), vec2(12.98, 78.23))).mul(43758.5));
  },
  { at: "vec2", return: "float" },
);
export const guardAt = Fn(
  ([vGarb, vDye, at]: [Node<"float">, Node<"vec3">, Node<"vec2">]) => {
    const c = vDye.toVar();
    const x = at.x.sub(0.5).mul(1.05),
      y = at.y.mul(2.0),
      e = max(fwidth(y), 0.001),
      weave = add(0.95, mul(0.05, sin(at.x.mul(900.0))).mul(sin(at.y.mul(1700.0)))).toVar();
    If(vGarb.lessThan(1.5), () => {
      c.assign(mix(c, WHITE, seamAt(x.sub(0.021), 0.0022)));
      If(y.greaterThan(1.1).and(y.lessThan(1.484)), () => {
        c.assign(mix(BUTTON, c, smoothstep(0.0085, 0.0105, length(vec2(x, mod(y.sub(1.1), 0.048).sub(0.024))))));
      });
      const trim = min(
        max(
          abs(abs(at.x.sub(0.5)).sub(0.25))
            .mul(1.05)
            .sub(0.034),
          sub(1.4, y),
        ),
        sub(1.505, y),
      );
      c.assign(mix(mix(c, NIGHT, sub(1.0, smoothstep(e.negate(), e, trim))), WHITE, seamAt(trim.add(0.003), 0.0024)));
    })
      .ElseIf(vGarb.lessThan(2.5), () => {
        const cuff = y.sub(0.86);
        c.assign(mix(mix(c, NIGHT, smoothstep(e.negate(), e, cuff)), WHITE, seamAt(cuff, 0.006)));
      })
      .ElseIf(vGarb.lessThan(3.5), () => {
        c.assign(beltAt(at));
      })
      .ElseIf(vGarb.greaterThan(6.5).and(vGarb.lessThan(7.5)), () => {
        const along = fract(at.x.mul(34.0)).sub(0.5);
        c.assign(
          BUTTON.mul(
            add(
              0.3,
              mul(1.0, smoothstep(0.2, 0.5, length(vec2(along.mul(1.5), at.y.sub(0.5).mul(2.4))))).mul(
                add(0.6, mul(0.8, abs(along))),
              ),
            ),
          ),
        );
        weave.assign(1.0);
      })
      .ElseIf(vGarb.greaterThan(5.5).and(vGarb.lessThan(6.5)), () => {
        c.assign(
          vec3(0.007, 0.006, 0.006).add(
            mul(
              0.016,
              grainAt(vec2(at.x.mul(170.0), at.y.mul(26.0).add(mul(9.0, grainAt(vec2(at.x.mul(170.0), 3.0)))))),
            ),
          ),
        );
        weave.assign(1.0);
      })
      .ElseIf(vGarb.greaterThan(8.5).and(vGarb.lessThan(9.5)), () => {
        c.mulAssign(add(0.55, mul(0.45, smoothstep(0.0, 0.015, at.y))));
        weave.assign(1.0);
      })
      .ElseIf(vGarb.greaterThan(9.5).and(vGarb.lessThan(10.5)), () => {
        const w = max(fwidth(at.x), 0.002);
        c.assign(mix(vec3(0.5, 0.01, 0.014), NIGHT, smoothstep(sub(0.016, w), add(0.016, w), abs(at.x.sub(0.25)))));
      });
    return c.mul(weave);
  },
  { vGarb: "float", vDye: "vec3", at: "vec2", return: "vec3" },
);
export const fieldAt = Fn(
  ([vGarb, vDye, at]: [Node<"float">, Node<"vec3">, Node<"vec2">]) => {
    const result = vec3().toVar();
    Loop(1, () => {
      const c = vDye.toVar();
      const x = at.x.sub(0.5).mul(1.05),
        y = at.y.mul(2.0),
        weave = add(0.93, mul(0.07, sin(at.x.mul(900.0))).mul(sin(at.y.mul(1700.0)))),
        blot = add(
          0.9,
          mul(0.1, sin(at.x.mul(37.0).add(mul(4.0, sin(at.y.mul(21.0)))))).mul(
            sin(at.y.mul(43.0).add(mul(3.0, sin(at.x.mul(19.0))))),
          ),
        );
      If(vGarb.lessThan(1.5), () => {
        c.mulAssign(sub(1.0, mul(0.5, seamAt(x.sub(0.016), 0.0018))));
        Loop({ start: -1.0, end: 1.5, type: "float", update: 2.0 }, ({ i: side }) => {
          const q = abs(vec2(x.sub(side.mul(0.1)), y.sub(1.27))).sub(vec2(0.062, 0.07));
          c.mulAssign(sub(1.0, mul(0.35, seamAt(max(q.x, q.y), 0.0016))));
          If(max(q.x, q.y).lessThan(0.0), () => {
            c.mulAssign(sub(1.0, mul(0.4, seamAt(y.sub(1.3), 0.0018))));
          });
        });
      })
        .ElseIf(vGarb.lessThan(2.5), () => {
          c.mulAssign(sub(1.0, mul(0.35, seamAt(y.sub(0.9), 0.003))));
        })
        .ElseIf(vGarb.greaterThan(5.5).and(vGarb.lessThan(6.5)), () => {
          result.assign(vec3(0.01, 0.022, 0.014));
          Break();
        })
        .ElseIf(vGarb.greaterThan(8.5).and(vGarb.lessThan(9.5)), () => {
          result.assign(vec3(0.007));
          Break();
        })
        .ElseIf(vGarb.greaterThan(9.5).and(vGarb.lessThan(10.5)), () => {
          c.assign(vDye.mul(0.92).mul(sub(1.0, mul(0.35, seamAt(abs(y.sub(0.72)).sub(0.08), 0.002)))));
        });
      result.assign(c.mul(weave).mul(blot));
    });
    return result;
  },
  { vGarb: "float", vDye: "vec3", at: "vec2", return: "vec3" },
);
