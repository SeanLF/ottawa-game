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
  sin,
  add,
  mod,
  length,
  min,
  floor,
  cos,
  float,
  int,
  step,
} from "three/tsl";
import { seamAt } from "./cloth-stitch.ts";
import { grainAt } from "./cloth-service.ts";
const HATS = array([
    vec3(0.005, 0.0046, 0.005),
    vec3(0.0189, 0.0135, 0.0119),
    vec3(0.0415, 0.0385, 0.0356),
    vec3(0.0738, 0.043, 0.021),
    vec3(0.005, 0.0046, 0.005),
    vec3(0.1087, 0.0939, 0.0697),
    vec3(0.0278, 0.0189, 0.0152),
    vec3(0.0135, 0.017, 0.0242),
  ]),
  STRAWS = array([
    vec3(0.5924, 0.4313, 0.1768),
    vec3(0.5295, 0.3686, 0.1361),
    vec3(0.6592, 0.5174, 0.259),
    vec3(0.005, 0.0046, 0.005),
    vec3(0.5924, 0.4313, 0.1768),
    vec3(0.021, 0.017, 0.0254),
    vec3(0.5295, 0.3686, 0.1361),
    vec3(0.0658, 0.0189, 0.021),
  ]),
  LINEN = vec3(0.62, 0.58, 0.49),
  HORN = vec3(0.018, 0.014, 0.011),
  GILT = vec3(0.42, 0.27, 0.08);
const knotsAt = Fn(
  ([at]: [Node<"vec2">]) => {
    return add(0.86, mul(0.28, fract(sin(dot(floor(at.mul(vec2(260.0, 420.0))), vec2(12.98, 78.23))).mul(43758.5))));
  },
  { at: "vec2", return: "float" },
);
const trimsAt = Fn(
  ([vGarb, vDye, vTwo, uCut, at]: [Node<"float">, Node<"vec3">, Node<"vec4">, Node<"float">, Node<"vec2">]) => {
    const result = vec3().toVar();
    Loop(1, () => {
      const c = vDye.toVar();
      const own = int(clamp(vTwo.w.add(0.5), 0.0, float(8 - 1)));
      If(vGarb.lessThan(5.5), () => {
        const edge = min(at.y.mul(2.0), 1.0);
        c.mulAssign(
          knotsAt(at.mul(0.6)).mul(
            add(0.86, mul(0.14, smoothstep(0.1, 0.5, abs(fract(at.x.mul(46.0).add(at.y.mul(22.0))).sub(0.5))))),
          ),
        );
        If(uCut.greaterThan(13.5), () => {
          c.assign(mix(c.mul(0.55), c, smoothstep(0.045, 0.055, abs(edge.sub(0.13)))));
          If(edge.lessThan(0.05), () => {
            c.mulAssign(add(0.55, mul(0.75, step(0.5, fract(at.x.mul(120.0))))));
          });
        });
        result.assign(c);
        Break();
      });
      If(vGarb.lessThan(6.5), () => {
        If(at.y.lessThan(0.46), () => {
          c.assign(STRAWS.element(own).mul(add(0.86, mul(0.14, sin(at.y.mul(900.0))))));
          result.assign(select(at.y.greaterThan(0.27).and(at.y.lessThan(0.405)), vTwo.rgb.mul(0.8), c));
          Break();
        });
        c.assign(HATS.element(own));
        If(at.y.lessThan(0.7), () => {
          result.assign(c.mul(select(at.y.greaterThan(0.552).and(at.y.lessThan(0.592)), 0.35, 1.0)));
          Break();
        });
        If(at.y.lessThan(0.9), () => {
          result.assign(
            c
              .mul(
                add(
                  0.7,
                  mul(
                    0.3,
                    smoothstep(
                      0.0,
                      0.5,
                      abs(fract(at.x.mul(select(at.y.lessThan(0.755), 38.0, 14.0))).sub(0.5)).mul(2.0),
                    ),
                  ),
                ),
              )
              .mul(select(at.y.lessThan(0.755), 1.7, 1.0)),
          );
          Break();
        });
        result.assign(
          c
            .mul(knotsAt(at))
            .mul(
              select(at.y.greaterThan(0.95), 0.75, sub(1.0, mul(0.45, seamAt(fract(at.x.mul(8.0)).sub(0.5), 0.012)))),
            ),
        );
        Break();
      });
      If(vGarb.lessThan(7.5), () => {
        result.assign(c.mul(0.9));
        Break();
      });
      If(vGarb.lessThan(8.5), () => {
        result.assign(vec3(0.04, 0.024, 0.014));
        Break();
      });
      result.assign(vec3(0.0085, 0.007, 0.0062).mul(add(0.7, mul(0.6, smoothstep(0.0, 0.03, at.y)))));
    });
    return result;
  },
  { vGarb: "float", vDye: "vec3", vTwo: "vec4", uCut: "float", at: "vec2", return: "vec3" },
);
const suitLapel = ({
  c,
  work,
  lapel,
  open,
  y,
  side,
  today,
  vTwo,
  x,
  e,
  closed,
}: {
  c: Node<"vec3">;
  work: Node<"bool">;
  lapel: Node<"float">;
  open: Node<"float">;
  y: Node<"float">;
  side: Node<"float">;
  today: Node<"bool">;
  vTwo: Node<"vec4">;
  x: Node<"float">;
  e: Node<"float">;
  closed: Node<"bool">;
}) => {
  If(work.not(), () => {
    c.mulAssign(
      sub(
        1.0,
        mul(
          0.5,
          max(
            seamAt(lapel, 0.0022),
            select(
              lapel.lessThan(0.0).and(open.greaterThan(0.012)),
              seamAt(y.sub(1.425).add(mul(0.55, side.sub(0.05))), 0.002),
              0.0,
            ),
          ),
        ),
      ),
    );
  });
  const shirt = side.sub(mul(0.4, y.sub(1.33))).sub(mul(0.6, max(0.0, y.sub(1.47)))),
    knot = select(
      today,
      side.sub(0.034).add(mul(0.05, max(0.0, y.sub(1.2)))),
      side.sub(0.017).sub(mul(0.05, max(0.0, y.sub(1.45)))),
    );
  const vest = mix(c, vTwo.rgb, 0.1).mul(0.72).toVar();
  vest.assign(mix(HORN.mul(2.2), vest, smoothstep(0.0055, 0.0075, length(vec2(x, mod(y.sub(1.2), 0.05).sub(0.025))))));
  const white = LINEN.mul(sub(1.0, mul(0.3, seamAt(y.sub(1.502), 0.002)))),
    under = select(
      work,
      mix(vTwo.rgb, white, smoothstep(e.negate(), e, abs(y.sub(1.475)).sub(0.03))),
      mix(vTwo.rgb.mul(0.8), white, max(smoothstep(e.negate(), e, knot), smoothstep(e.negate(), e, y.sub(1.512)))),
    ).toVar();
  If(work.not().and(closed.not()).and(today.not()), () => {
    under.assign(mix(under, vest, smoothstep(e.negate(), e, shirt)));
  });
  c.assign(mix(under, c, smoothstep(e.negate(), e, open)));
};
export const suitAt = Fn(
  ([vGarb, vDye, vTwo, uCut, at]: [Node<"float">, Node<"vec3">, Node<"vec4">, Node<"float">, Node<"vec2">]) => {
    const result = vec3().toVar();
    Loop(1, () => {
      const c = vDye.toVar();
      const x = at.x.sub(0.5).mul(1.05),
        side = abs(x),
        y = at.y.mul(2.0),
        e = max(fwidth(y), 0.001),
        weave = knotsAt(at);
      const work = uCut.greaterThan(9.5).and(uCut.lessThan(10.5)),
        frock = uCut.greaterThan(10.5).and(uCut.lessThan(11.5)),
        today = uCut.greaterThan(15.5),
        closed = uCut.greaterThan(11.5).and(today.not());
      const back = step(0.25, abs(at.x.sub(0.5)));
      If(vGarb.lessThan(1.5), () => {
        const foot = select(closed, 1.375, select(work, 1.29, select(frock, 1.17, 1.205))),
          open = side
            .sub(select(closed, 0.4, select(work, 0.42, 0.31)).mul(y.sub(foot)))
            .sub(mul(0.9, max(0.0, y.sub(1.47))));
        If(back.greaterThan(0.5), () => {
          result.assign(
            c
              .mul(weave)
              .mul(
                sub(1.0, mul(0.35, seamAt(abs(at.x.sub(0.5)).sub(0.5), 0.002))).sub(
                  select(work, mul(0.5, seamAt(y.sub(1.06), 0.004)), 0.0),
                ),
              )
              .mul(select(work, 0.7, 1.0)),
          );
          Break();
        });
        const lapel = open.sub(mul(0.056, smoothstep(foot, foot.add(0.14), y))),
          first = foot.sub(0.025),
          last = select(work, 0.96, select(frock, 1.02, select(closed, 0.98, 0.98))),
          gap = select(closed, 0.125, select(work, 0.062, 0.095));
        If(y.lessThan(foot), () => {
          c.mulAssign(sub(1.0, mul(0.5, seamAt(x.sub(select(closed.or(frock), 0.085, 0.018)), 0.0018))));
        });
        If(y.lessThan(first).and(y.greaterThan(last)), () => {
          const b = vec2(select(closed.or(frock), side.sub(0.055), x), mod(first.sub(y), gap).sub(gap.mul(0.5)));
          c.assign(mix(HORN, c, smoothstep(0.0085, 0.011, length(b))));
        });
        If(work.not(), () => {
          const flap = max(abs(side.sub(0.112)).sub(0.062), abs(y.sub(0.93)).sub(0.024));
          c.mulAssign(sub(1.0, mul(0.45, seamAt(flap, 0.0022))));
          If(frock, () => {
            c.mulAssign(sub(1.0, mul(0.4, seamAt(y.sub(1.07), 0.0025))));
          });
        });
        If(y.greaterThan(foot), () => {
          suitLapel({ c, work, lapel, open, y, side, today, vTwo, x, e, closed });
        });
        result.assign(c.mul(weave));
        Break();
      });
      If(vGarb.lessThan(2.5), () => {
        result.assign(
          select(
            work,
            LINEN.mul(mix(0.8, 0.94, smoothstep(0.1, 0.3, abs(fract(at.x.mul(26.0)).sub(0.5))))).mul(
              sub(1.0, mul(0.35, seamAt(y.sub(0.93), 0.006))),
            ),
            select(
              y.greaterThan(0.972).and(closed.not()),
              LINEN,
              c.mul(weave).mul(sub(1.0, mul(0.4, seamAt(y.sub(0.9), 0.004)))),
            ),
          ),
        );
        Break();
      });
      If(vGarb.greaterThan(9.5), () => {
        result.assign(
          c
            .mul(weave)
            .mul(select(today, 1.0, add(0.8, mul(0.2, smoothstep(0.06, 0.14, abs(fract(at.x.mul(22.0)).sub(0.5)))))))
            .mul(mix(0.75, 1.0, smoothstep(0.0, 0.18, at.y))),
        );
        Break();
      });
      result.assign(trimsAt(vGarb, vDye, vTwo, uCut, at));
    });
    return result;
  },
  { vGarb: "float", vDye: "vec3", vTwo: "vec4", uCut: "float", at: "vec2", return: "vec3" },
);
export const gownAt = Fn(
  ([vGarb, vDye, vTwo, uCut, at]: [Node<"float">, Node<"vec3">, Node<"vec4">, Node<"float">, Node<"vec2">]) => {
    const result = vec3().toVar();
    Loop(1, () => {
      const c = vDye.toVar();
      const x = at.x.sub(0.5).mul(0.92),
        side = abs(x),
        y = at.y.mul(2.0),
        weave = add(
          0.93,
          mul(0.14, fract(sin(dot(floor(at.mul(vec2(300.0, 520.0))), vec2(12.98, 78.23))).mul(43758.5))),
        );
      const cold = uCut.greaterThan(14.5);
      const front = sub(1.0, step(0.25, abs(at.x.sub(0.5))));
      If(vGarb.lessThan(1.5), () => {
        If(cold, () => {
          If(front.greaterThan(0.5), () => {
            c.mulAssign(sub(1.0, mul(0.5, seamAt(x.sub(0.05), 0.002))));
            If(y.greaterThan(0.84).and(y.lessThan(1.4)), () => {
              c.assign(
                mix(HORN, c, smoothstep(0.0095, 0.012, length(vec2(x.sub(0.025), mod(y.sub(0.84), 0.112).sub(0.056))))),
              );
            });
          });
          c.mulAssign(sub(1.0, mul(0.4, max(seamAt(y.sub(0.735), 0.0025), seamAt(y.sub(0.765), 0.0025)))));
          If(y.greaterThan(1.445), () => {
            c.assign(vTwo.rgb.mul(0.35).mul(add(0.8, mul(0.5, grainAt(at.mul(vec2(220.0, 260.0)))))));
          });
          result.assign(c.mul(weave));
          Break();
        });
        const yoke = sub(1.375, mul(0.05, cos(at.x.mul(12.566))));
        If(y.lessThan(yoke), () => {
          c.mulAssign(
            sub(1.0, mul(0.22, smoothstep(0.55, 0.95, abs(fract(side.div(0.024)).sub(0.5)).mul(2.0))).mul(front)),
          );
        });
        c.mulAssign(sub(1.0, mul(0.4, seamAt(y.sub(yoke), 0.0022))));
        If(front.greaterThan(0.5).and(y.greaterThan(1.13)).and(y.lessThan(1.485)), () => {
          c.assign(
            mix(vTwo.rgb.mul(0.5), c, smoothstep(0.0045, 0.0062, length(vec2(x, mod(y.sub(1.13), 0.042).sub(0.021))))),
          );
        });
        If(y.greaterThan(1.488), () => {
          c.assign(mix(c, vTwo.rgb, 0.75));
          If(length(vec2(x, y.sub(1.505))).lessThan(0.011), () => {
            c.assign(GILT);
          });
        });
        result.assign(c.mul(weave));
        Break();
      });
      If(vGarb.lessThan(2.5), () => {
        result.assign(
          select(
            y.greaterThan(0.958).and(cold.not()),
            LINEN,
            c
              .mul(sub(1.0, mul(0.4, seamAt(y.sub(0.9), 0.004))))
              .mul(sub(1.0, mul(0.2, smoothstep(0.45, 0.2, y)).mul(add(0.5, mul(0.5, sin(at.x.mul(62.8))))))),
          ).mul(weave),
        );
        Break();
      });
      If(vGarb.lessThan(3.5), () => {
        result.assign(
          select(
            abs(x)
              .lessThan(0.022)
              .and(abs(y.sub(1.0)).lessThan(0.02)),
            GILT,
            HORN.mul(1.4),
          ),
        );
        Break();
      });
      If(vGarb.lessThan(4.5), () => {
        c.mulAssign(add(0.84, mul(0.16, cos(at.x.mul(62.8)))));
        c.mulAssign(sub(1.0, mul(0.35, max(seamAt(y.sub(0.16), 0.004), seamAt(y.sub(0.2), 0.004)))));
        c.assign(mix(vec3(0.07, 0.055, 0.04), c, add(0.55, mul(0.45, smoothstep(0.07, 0.17, y)))));
        If(cold.not().and(vTwo.w.greaterThan(5.5)), () => {
          const hem = max(abs(at.x.sub(0.5)).sub(0.135), sub(0.3, y));
          c.assign(
            mix(
              LINEN.mul(add(0.88, mul(0.12, cos(at.x.mul(62.8))))).mul(sub(1.0, mul(0.25, seamAt(y.sub(0.36), 0.004)))),
              c,
              smoothstep(-0.003, 0.003, hem),
            ),
          );
        });
        result.assign(c.mul(weave));
        Break();
      });
      result.assign(trimsAt(vGarb, vDye, vTwo, uCut, at));
    });
    return result;
  },
  { vGarb: "float", vDye: "vec3", vTwo: "vec4", uCut: "float", at: "vec2", return: "vec3" },
);
