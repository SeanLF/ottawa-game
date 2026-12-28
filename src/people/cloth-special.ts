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
  mix,
  mul,
  Loop,
  Break,
  fract,
  select,
  vec2,
  sin,
  add,
  mod,
  length,
  min,
  int,
  step,
} from "three/tsl";
import { leafAt, seamAt } from "./cloth-stitch.ts";
import { grainAt } from "./cloth-service.ts";
import { letterAt, wordAt } from "./cloth-duty.ts";
const bandedAt = Fn(
  ([c_immutable, off, soft]: [Node<"vec3">, Node<"float">, Node<"float">]) => {
    const c = c_immutable.toVar();
    const SILVER = vec3(0.6, 0.62, 0.63),
      EDGE = vec3(0.62, 0.8, 0.03);
    c.assign(mix(EDGE, c, smoothstep(sub(0.034, soft), add(0.034, soft), off)));
    return mix(SILVER, c, smoothstep(sub(0.022, soft), add(0.022, soft), off));
  },
  { c: "vec3", off: "float", soft: "float", return: "vec3" },
);
export const brightAt = Fn(
  ([vGarb, vDye, vTwo, uCut, at]: [Node<"float">, Node<"vec3">, Node<"vec4">, Node<"float">, Node<"vec2">]) => {
    const result = vec3().toVar();
    Loop(1, () => {
      const c = vDye.toVar();
      const x = at.x.sub(0.5).mul(1.05),
        y = at.y.mul(2.0),
        mid = min(abs(x), sub(0.525, abs(x))),
        weave = add(0.96, mul(0.04, sin(at.x.mul(900.0))).mul(sin(at.y.mul(1700.0)))),
        soft = max(fwidth(y), 0.0015);
      If(uCut.greaterThan(17.5), () => {
        If(vGarb.lessThan(1.5), () => {
          If(y.lessThan(1.06), () => {
            result.assign(
              vec3(0.013, 0.016, 0.028)
                .mul(weave)
                .mul(sub(1.0, mul(0.4, seamAt(x, 0.0016)))),
            );
            Break();
          });
          result.assign(c.mul(weave).mul(sub(1.0, mul(0.35, seamAt(x, 0.0016)))));
          Break();
        });
        If(vGarb.greaterThan(2.5).and(vGarb.lessThan(3.5)), () => {
          result.assign(vec3(0.008));
          Break();
        });
        If(vGarb.greaterThan(3.5).and(vGarb.lessThan(4.5)), () => {
          const back = at.y.lessThan(0.45);
          const h = select(back, at.y, at.y.sub(0.5)),
            edge = max(fwidth(h), fwidth(x));
          c.assign(
            bandedAt(vTwo.rgb, min(abs(h.sub(0.075)), select(h.greaterThan(0.075), abs(abs(x).sub(0.105)), 9.0)), edge),
          );
          result.assign(select(back, c, c.mul(sub(1.0, mul(0.55, seamAt(x, 0.002))))));
          Break();
        });
        result.assign(c.mul(weave));
        Break();
      });
      If(vGarb.lessThan(1.5), () => {
        c.assign(bandedAt(c, min(abs(y.sub(1.05)), select(y.greaterThan(1.05), abs(mid.sub(0.125)), 9.0)), soft));
        result.assign(c.mul(weave).mul(sub(1.0, mul(0.5, seamAt(x, 0.004)))));
        Break();
      });
      If(vGarb.lessThan(2.5), () => {
        result.assign(bandedAt(c, abs(y.sub(1.12)), soft).mul(weave));
        Break();
      });
      If(vGarb.greaterThan(5.5).and(vGarb.lessThan(6.5)), () => {
        c.mulAssign(
          add(0.78, mul(0.22, smoothstep(0.1, 0.45, abs(fract(at.x.mul(44.0)).sub(0.5))))).sub(
            mul(0.25, seamAt(at.y.sub(0.18), 0.012)),
          ),
        );
      });
      result.assign(c.mul(weave));
    });
    return result;
  },
  { vGarb: "float", vDye: "vec3", vTwo: "vec4", uCut: "float", at: "vec2", return: "vec3" },
);
const bandsAt = Fn(
  ([d]: [Node<"float">]) => {
    const e = max(fwidth(d), 0.0008);
    return max(
      sub(1.0, smoothstep(sub(0.02, e), add(0.02, e), abs(d.sub(0.034)))),
      sub(1.0, smoothstep(sub(0.009, e), add(0.009, e), abs(d.add(0.012)))),
    );
  },
  { d: "float", return: "float" },
);
const stripesAt = Fn(
  ([vDye, vTwo, y]: [Node<"vec3">, Node<"vec4">, Node<"float">]) => {
    const k = fract(y.div(0.27)),
      e = max(fwidth(y).div(0.27), 0.002);
    const dark = vec3(0.01, 0.01, 0.012),
      c = mix(vTwo.rgb, vDye, smoothstep(sub(0.3, e), add(0.3, e), k)).toVar();
    c.assign(mix(c, dark, smoothstep(sub(0.4, e), add(0.4, e), k)));
    c.assign(mix(c, vDye, smoothstep(sub(0.9, e), add(0.9, e), k)));
    return mix(c, vTwo.rgb, smoothstep(sub(1.0, e), 1.0, k));
  },
  { vDye: "vec3", vTwo: "vec4", y: "float", return: "vec3" },
);
export const hockeyAt = Fn(
  ([vGarb, vDye, vTwo, uCut, at]: [Node<"float">, Node<"vec3">, Node<"vec4">, Node<"float">, Node<"vec2">]) => {
    const result = vec3().toVar();
    Loop(1, () => {
      const PADS = vec3(0.011, 0.013, 0.014);
      const c = vDye.toVar(),
        pale = vTwo.rgb.toVar();
      const x = at.x.sub(0.5).mul(1.05),
        back = fract(at.x.add(0.5)).sub(0.5).mul(1.05),
        y = at.y.mul(2.0),
        soft = max(fwidth(y), fwidth(x)),
        weave = add(0.93, mul(0.07, sin(at.x.mul(760.0))).mul(sin(at.y.mul(1500.0))));
      If(vGarb.lessThan(1.5), () => {
        const ringed = uCut.greaterThan(23.5);
        If(ringed, () => {
          c.assign(stripesAt(vDye, vTwo, y));
          pale.assign(vDye);
        }).Else(() => {
          c.assign(mix(c, pale, bandsAt(y.sub(0.86))));
        });
        If(ringed.and(abs(at.x.sub(0.5)).lessThan(0.25)), () => {
          const disc = length(vec2(x, y.sub(1.225)));
          c.assign(mix(vDye, c, smoothstep(sub(0.118, soft), add(0.118, soft), disc)));
          If(leafAt(vec2(x.mul(108.0), sub(11.5, y.sub(1.225).mul(108.0)))), () => {
            c.assign(vTwo.rgb);
          });
        }).ElseIf(leafAt(vec2(x.mul(92.0), sub(11.5, y.sub(1.225).mul(92.0)))), () => {
          c.assign(pale);
        });
        const p = vec2(back, y.sub(1.13)).div(0.21).add(vec2(0.92, 0.0));
        const d = letterAt(p, int(123)).toVar();
        d.assign(min(d, letterAt(p.sub(vec2(0.5, 0.0)), int(128))));
        d.assign(min(d, letterAt(p.sub(vec2(1.02, 0.0)), int(109))));
        const w = max(soft.div(0.21), 0.01);
        If(abs(at.x.sub(0.5)).greaterThan(0.25), () => {
          c.assign(mix(c, pale, sub(1.0, smoothstep(sub(0.085, w), add(0.085, w), d))));
        });
        If(y.greaterThan(1.5), () => {
          c.assign(pale);
        }).Else(() => {
          c.mulAssign(sub(1.0, mul(0.35, seamAt(y.sub(1.5), 0.002))));
        });
        result.assign(c.mul(weave));
        Break();
      });
      If(vGarb.lessThan(2.5), () => {
        result.assign(
          select(uCut.greaterThan(23.5), stripesAt(vDye, vTwo, y), mix(c, pale, bandsAt(y.mul(0.5).sub(0.3)))).mul(
            weave,
          ),
        );
        Break();
      });
      If(vGarb.greaterThan(5.5).and(vGarb.lessThan(6.5)), () => {
        result.assign(
          pale.mul(select(at.y.lessThan(0.05), 0.25, 1.0)).mul(
            sub(
              1.0,
              mul(0.75, smoothstep(0.62, 0.8, abs(fract(at.x.mul(12.0)).sub(0.5)).mul(2.0)))
                .mul(step(0.34, at.y))
                .mul(step(at.y, 0.62)),
            ),
          ),
        );
        Break();
      });
      If(vGarb.greaterThan(7.5).and(vGarb.lessThan(8.5)), () => {
        result.assign(
          mix(c, pale, sub(1.0, smoothstep(0.1, 0.12, abs(at.y.sub(0.4))))).mul(
            add(0.75, mul(0.25, smoothstep(0.1, 0.25, abs(fract(at.y.mul(26.0)).sub(0.5))))),
          ),
        );
        Break();
      });
      If(vGarb.greaterThan(8.5).and(vGarb.lessThan(9.5)), () => {
        result.assign(select(y.lessThan(0.026), vec3(0.62), PADS.mul(1.6)));
        Break();
      });
      If(vGarb.greaterThan(9.5).and(vGarb.lessThan(10.5)), () => {
        If(y.greaterThan(0.5), () => {
          result.assign(PADS.mul(weave).mul(sub(1.0, mul(0.4, seamAt(y.sub(0.53), 0.003)))));
          Break();
        });
        result.assign(mix(c, pale, bandsAt(y.sub(0.31))).mul(add(0.86, mul(0.14, sin(at.x.mul(420.0))))));
        Break();
      });
      result.assign(c.mul(weave));
    });
    return result;
  },
  { vGarb: "float", vDye: "vec3", vTwo: "vec4", uCut: "float", at: "vec2", return: "vec3" },
);
export const tacticalAt = Fn(
  ([vGarb, vDye, at]: [Node<"float">, Node<"vec3">, Node<"vec2">]) => {
    const result = vec3().toVar();
    Loop(1, () => {
      const HIDE = vec3(0.0075),
        VEST = vec3(0.0105, 0.0115, 0.0125),
        PALE = vec3(0.5, 0.51, 0.5);
      const c = vDye.toVar();
      const x = at.x.sub(0.5).mul(1.05),
        y = at.y.mul(2.0),
        weave = add(0.95, mul(0.05, sin(at.x.mul(900.0))).mul(sin(at.y.mul(1700.0))));
      If(vGarb.lessThan(2.5), () => {
        result.assign(c.mul(weave).mul(sub(1.0, mul(0.4, seamAt(select(vGarb.lessThan(1.5), x, y.sub(0.9)), 0.002)))));
        Break();
      });
      If(vGarb.lessThan(3.5), () => {
        result.assign(HIDE.mul(select(at.y.greaterThan(0.7), 1.25, 1.0)));
        Break();
      });
      If(vGarb.lessThan(4.5), () => {
        const back = at.y.lessThan(0.45);
        const h = select(back, at.y, at.y.sub(0.5)),
          soft = max(fwidth(h), fwidth(x)),
          row = h.sub(0.031).div(0.04),
          web = abs(fract(row).sub(0.5)).mul(0.04);
        c.assign(VEST);
        If(h.greaterThan(0.012).and(h.lessThan(0.17)).and(row.greaterThan(0.0)).and(row.lessThan(3.0)), () => {
          c.mulAssign(sub(1.0, mul(0.35, sub(1.0, smoothstep(sub(0.0125, soft), add(0.0125, soft), web)))));
        });
        c.mulAssign(sub(1.0, mul(0.5, max(seamAt(h.sub(0.009), 0.0014), seamAt(h.sub(0.172), 0.0018)))));
        result.assign(
          mix(c, PALE, wordAt(vec2(x, h.sub(select(back, 0.232, 0.226))), select(back, 0.056, 0.036), false, soft)).mul(
            weave,
          ),
        );
        Break();
      });
      If(vGarb.greaterThan(5.5).and(vGarb.lessThan(6.5)), () => {
        result.assign(
          c.mul(select(at.y.lessThan(0.1), 0.5, 0.8)).mul(sub(1.0, mul(0.4, seamAt(at.y.sub(0.24), 0.012)))),
        );
        Break();
      });
      If(vGarb.greaterThan(7.5).and(vGarb.lessThan(9.5)), () => {
        result.assign(HIDE);
        Break();
      });
      result.assign(c.mul(weave));
    });
    return result;
  },
  { vGarb: "float", vDye: "vec3", at: "vec2", return: "vec3" },
);
export const turnoutAt = Fn(
  ([vGarb, vDye, at]: [Node<"float">, Node<"vec3">, Node<"vec2">]) => {
    const result = vec3().toVar();
    Loop(1, () => {
      const c = vDye.toVar();
      const x = at.x.sub(0.5).mul(1.05),
        y = at.y.mul(2.0),
        weave = add(0.95, mul(0.05, sin(at.x.mul(900.0))).mul(sin(at.y.mul(1700.0)))),
        soft = max(fwidth(y), 0.0015);
      If(vGarb.lessThan(1.5), () => {
        c.mulAssign(sub(1.0, mul(0.5, seamAt(abs(x).sub(0.03), 0.002))));
        const low = abs(vec2(abs(x).sub(0.13), y.sub(0.92)));
        c.mulAssign(sub(1.0, mul(0.45, seamAt(max(low.x.sub(0.065), low.y.sub(0.075)), 0.002))));
        If(y.greaterThan(0.86).and(y.lessThan(1.44)), () => {
          const hook = max(abs(x).sub(0.026), abs(mod(y, 0.14).sub(0.07)).sub(0.008));
          If(hook.lessThan(0.0), () => {
            c.assign(vec3(0.3, 0.31, 0.32));
          });
        });
        If(y.greaterThan(1.47), () => {
          c.assign(vec3(0.012));
        });
        result.assign(bandedAt(c, min(abs(y.sub(0.76)), abs(y.sub(1.17))), soft).mul(weave));
        Break();
      });
      If(vGarb.lessThan(2.5), () => {
        result.assign(bandedAt(c, min(abs(y.sub(0.62)), abs(y.sub(1.02))), soft).mul(weave));
        Break();
      });
      If(vGarb.greaterThan(5.5).and(vGarb.lessThan(6.5)), () => {
        result.assign(
          vDye.mul(select(at.y.greaterThan(0.24), 1.0, 0.85)).mul(sub(1.0, mul(0.35, seamAt(at.y.sub(0.3), 0.02)))),
        );
        Break();
      });
      If(vGarb.greaterThan(6.5).and(vGarb.lessThan(7.5)), () => {
        result.assign(
          select(
            max(abs(at.x.sub(0.5)).mul(2.0), abs(at.y.sub(0.5)).mul(2.0)).greaterThan(0.74),
            vec3(0.42, 0.44, 0.45),
            vec3(0.014),
          ),
        );
        Break();
      });
      If(vGarb.greaterThan(7.5).and(vGarb.lessThan(8.5)), () => {
        result.assign(vDye.mul(add(0.8, mul(0.2, grainAt(at.mul(300.0))))));
        Break();
      });
      If(vGarb.greaterThan(8.5).and(vGarb.lessThan(9.5)), () => {
        result.assign(select(y.lessThan(0.03), vec3(0.45, 0.36, 0.02), vec3(0.01)));
        Break();
      });
      If(vGarb.greaterThan(9.5).and(vGarb.lessThan(10.5)), () => {
        result.assign(bandedAt(c, abs(y.sub(0.33)), soft).mul(weave));
        Break();
      });
      result.assign(c.mul(weave));
    });
    return result;
  },
  { vGarb: "float", vDye: "vec3", at: "vec2", return: "vec3" },
);
