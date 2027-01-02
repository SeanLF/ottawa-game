import {
  abs,
  add,
  array,
  Break,
  clamp,
  distance,
  Fn,
  float,
  fract,
  fwidth,
  If,
  int,
  Loop,
  length,
  max,
  min,
  mix,
  mod,
  mul,
  select,
  sin,
  smoothstep,
  sub,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { leafAt, seamAt } from "./cloth-stitch.ts";

const POLICE = array([int(31), int(119), int(82), int(128), int(83), int(91), int(0)]),
  HILL = array([int(31), int(31), int(107), int(8), int(107), int(31), int(31)]);
const POLICE_AT = array([float(0.0), float(0.8), float(1.6), float(2.16), float(2.7), float(3.5), float(9.0)]),
  HILL_AT = array([float(0.0), float(0.8), float(1.6), float(2.36), float(3.12), float(3.92), float(4.72)]);
const strokeAt = Fn(
  ([p, a, b]: [Node<"vec2">, Node<"vec2">, Node<"vec2">]) => {
    return distance(p, clamp(p, a, b));
  },
  { p: "vec2", a: "vec2", b: "vec2", return: "float" },
);
export const letterAt = Fn(
  ([p, strokes]: [Node<"vec2">, Node<"int">]) => {
    const L = float(0.09),
      R = float(0.55),
      M = float(0.5),
      T = float(0.91);
    const d = float(9.0).toVar();
    If(strokes.bitAnd(1).notEqual(0), () => {
      d.assign(min(d, strokeAt(p, vec2(L, T), vec2(R, T))));
    });
    If(strokes.bitAnd(2).notEqual(0), () => {
      d.assign(min(d, strokeAt(p, vec2(L, M), vec2(L, T))));
    });
    If(strokes.bitAnd(4).notEqual(0), () => {
      d.assign(min(d, strokeAt(p, vec2(R, M), vec2(R, T))));
    });
    If(strokes.bitAnd(8).notEqual(0), () => {
      d.assign(min(d, strokeAt(p, vec2(L, M), vec2(R, M))));
    });
    If(strokes.bitAnd(16).notEqual(0), () => {
      d.assign(min(d, strokeAt(p, vec2(L), vec2(L, M))));
    });
    If(strokes.bitAnd(32).notEqual(0), () => {
      d.assign(min(d, strokeAt(p, vec2(R, L), vec2(R, M))));
    });
    If(strokes.bitAnd(64).notEqual(0), () => {
      d.assign(min(d, strokeAt(p, vec2(L), vec2(R, L))));
    });
    If(strokes.bitAnd(128).notEqual(0), () => {
      d.assign(min(d, strokeAt(p, vec2(0.32, L), vec2(0.32, T))));
    });
    return d;
  },
  { p: "vec2", strokes: "int", return: "float" },
);
export const wordAt = Fn(
  ([p_immutable, tall, hill, soft_immutable]: [Node<"vec2">, Node<"float">, Node<"bool">, Node<"float">]) => {
    const result = float().toVar();
    Loop(1, () => {
      const soft = soft_immutable.toVar();
      const p = p_immutable.toVar();
      p.divAssign(tall);
      soft.assign(max(soft.div(tall), 0.01));
      const wide = select(hill, 5.36, 4.14);
      p.addAssign(vec2(wide.mul(0.5), 0.5));
      If(
        p.x
          .lessThan(-0.1)
          .or(p.x.greaterThan(wide.add(0.1)))
          .or(p.y.lessThan(-0.1))
          .or(p.y.greaterThan(1.1)),
        () => {
          result.assign(0.0);
          Break();
        },
      );
      const d = float(9.0).toVar();
      Loop(7, ({ i: k }) => {
        d.assign(
          min(
            d,
            letterAt(
              p.sub(vec2(select(hill, HILL_AT.element(k), POLICE_AT.element(k)), 0.0)),
              select(hill, HILL.element(k), POLICE.element(k)),
            ),
          ),
        );
      });
      result.assign(sub(1.0, smoothstep(sub(0.09, soft), add(0.09, soft), d)));
    });
    return result;
  },
  { p: "vec2", tall: "float", hill: "bool", soft: "float", return: "float" },
);
const dutyJacket = ({
  c,
  x,
  y,
  e,
  at,
  hill,
  navy,
  GOLD,
}: {
  c: Node<"vec3">;
  x: Node<"float">;
  y: Node<"float">;
  e: Node<"float">;
  at: Node<"vec2">;
  hill: Node<"bool">;
  navy: Node<"vec3">;
  GOLD: Node<"vec3">;
}) => {
  If(y.lessThan(1.06), () => {
    const w = max(fwidth(at.x), 0.002);
    c.assign(
      select(hill, navy, mix(GOLD, navy, smoothstep(sub(0.017, w), add(0.017, w), abs(abs(at.x.sub(0.5)).sub(0.25))))),
    );
    c.mulAssign(
      sub(
        1.0,
        mul(
          0.45,
          max(
            seamAt(x, 0.0016),
            select(
              y.greaterThan(0.9),
              seamAt(
                abs(x)
                  .sub(0.115)
                  .sub(mul(0.35, sub(1.03, y))),
                0.002,
              ),
              0.0,
            ),
          ),
        ),
      ),
    );
  }).Else(() => {
    c.mulAssign(sub(1.0, mul(0.4, max(seamAt(x.sub(0.016), 0.0014), seamAt(x.add(0.016), 0.0014)))));
    c.assign(mix(c.mul(0.45), c, smoothstep(0.0045, 0.006, length(vec2(x, mod(y, 0.08).sub(0.04))))));
    const strap = max(
      abs(abs(at.x.sub(0.5)).sub(0.25))
        .mul(1.05)
        .sub(0.034),
      sub(1.4, y),
    );
    c.assign(
      select(hill, c.mul(sub(1.0, mul(0.4, seamAt(strap, 0.0018)))), mix(navy, c, smoothstep(e.negate(), e, strap))),
    );
    const open = abs(x).sub(mul(0.55, y.sub(1.455)));
    If(y.greaterThan(1.455), () => {
      c.assign(mix(vec3(0.012, 0.014, 0.02), c, smoothstep(e.negate(), e, open)));
    });
    If(y.greaterThan(1.44), () => {
      c.mulAssign(sub(1.0, mul(0.4, seamAt(open.sub(mul(0.03, smoothstep(1.44, 1.5, y))), 0.0018))));
    });
    c.mulAssign(sub(1.0, mul(0.35, seamAt(y.sub(1.505), 0.002))));
  });
};
const dutyVest = ({
  c,
  x,
  at,
  hill,
  vest,
  PALE,
}: {
  c: Node<"vec3">;
  x: Node<"float">;
  at: Node<"vec2">;
  hill: Node<"bool">;
  vest: Node<"vec3">;
  PALE: Node<"vec3">;
}) => {
  const back = at.y.lessThan(0.45);
  const h = select(back, at.y, at.y.sub(0.5)),
    soft = max(fwidth(h), fwidth(x));
  c.assign(vest);
  const row = h.sub(0.031).div(0.04),
    web = abs(fract(row).sub(0.5)).mul(0.04);
  const lower = h.greaterThan(0.012).and(h.lessThan(0.17)).and(row.greaterThan(0.0)).and(row.lessThan(3.0));
  If(lower, () => {
    const on = sub(1.0, smoothstep(sub(0.0125, soft), add(0.0125, soft), web));
    c.assign(mix(c, vec3(0.0085, 0.009, 0.011), on.mul(0.9)));
    c.mulAssign(sub(1.0, mul(0.4, on).mul(seamAt(mod(x.add(0.019), 0.038).sub(0.019), 0.0012))));
  });
  c.mulAssign(sub(1.0, mul(0.5, max(seamAt(h.sub(0.009), 0.0014), seamAt(h.sub(0.172), 0.0018)))));
  If(back.not(), () => {
    If(h.greaterThan(0.18).and(h.lessThan(0.272)), () => {
      c.mulAssign(sub(1.0, mul(0.6, seamAt(abs(x).sub(0.092), 0.0022))));
    });
    const tag = abs(vec2(x.sub(0.068), h.sub(0.284)));
    If(max(tag.x.sub(0.032), tag.y.sub(0.008)).lessThan(0.0), () => {
      c.assign(vec3(0.006));
    });
  });
  c.assign(
    mix(
      c,
      PALE,
      wordAt(
        vec2(x, h.sub(select(back, 0.232, 0.226))),
        select(hill, select(back, 0.04, 0.027), select(back, 0.056, 0.036)),
        hill,
        soft,
      ),
    ),
  );
};
export const dutyAt = Fn(
  ([vGarb, vDye, uCut, at]: [Node<"float">, Node<"vec3">, Node<"float">, Node<"vec2">]) => {
    const result = vec3().toVar();
    Loop(1, () => {
      const hill = uCut.greaterThan(6.5);
      const navy = select(hill, vec3(0.0115, 0.014, 0.025), vec3(0.011, 0.016, 0.04)),
        vest = select(hill, vec3(0.013, 0.014, 0.02), vec3(0.0135, 0.017, 0.033));
      const GOLD = vec3(0.72, 0.42, 0.015),
        HIDE = vec3(0.0075),
        PALE = vec3(0.66, 0.67, 0.66);
      const c = vDye.toVar();
      const x = at.x.sub(0.5).mul(1.05),
        y = at.y.mul(2.0),
        e = max(fwidth(y), 0.001),
        weave = add(0.95, mul(0.05, sin(at.x.mul(900.0))).mul(sin(at.y.mul(1700.0)))).toVar();
      If(vGarb.lessThan(1.5), () => {
        dutyJacket({ c, x, y, e, at, hill, navy, GOLD });
      })
        .ElseIf(vGarb.lessThan(2.5), () => {
          const p = vec2(at.x.sub(0.75).mul(0.36), y.sub(0.19).mul(0.54));
          const shield = max(
              abs(p.x)
                .sub(0.034)
                .add(mul(0.9, max(0.0, p.y.sub(0.012)))),
              abs(p.y).sub(0.04),
            ),
            w = max(fwidth(p.y), 0.0008);
          c.mulAssign(sub(1.0, mul(0.4, seamAt(y.sub(0.9), 0.004))));
          If(shield.lessThan(0.004), () => {
            c.assign(
              mix(
                mix(vec3(0.01, 0.013, 0.032), c, smoothstep(w.negate(), w, shield)),
                GOLD.mul(0.8),
                seamAt(shield.add(0.0028), 0.0012),
              ),
            );
            If(leafAt(vec2(p.x.mul(480.0), add(11.5, p.y.add(0.004).mul(480.0)))), () => {
              c.assign(GOLD.mul(0.8));
            });
          });
        })
        .ElseIf(vGarb.lessThan(3.5), () => {
          c.assign(HIDE);
          If(at.y.greaterThan(0.7), () => {
            result.assign(c.mul(1.25));
            Break();
          });
          const p = abs(vec2(x, y.sub(1.0)));
          const box = max(p.x.sub(0.027), p.y.sub(0.022));
          c.assign(
            mix(
              c.mul(add(1.0, mul(1.6, seamAt(p.y.sub(0.024), 0.0012)))),
              vec3(0.035).mul(sub(1.0, mul(0.5, seamAt(box.add(0.005), 0.0014)))),
              sub(1.0, smoothstep(e.negate(), e, box)),
            ),
          );
          weave.assign(1.0);
        })
        .ElseIf(vGarb.lessThan(4.5), () => {
          dutyVest({ c, x, at, hill, vest, PALE });
        })
        .ElseIf(vGarb.greaterThan(5.5).and(vGarb.lessThan(6.5)), () => {
          If(hill, () => {
            c.assign(navy.mul(sub(1.0, mul(0.3, seamAt(fract(at.x.mul(6.0)).sub(0.5), 0.01)))));
          }).Else(() => {
            c.assign(select(at.y.lessThan(0.12), vec3(0.006), select(at.y.lessThan(0.35), GOLD, navy)));
            If(leafAt(vec2(at.x.sub(0.5).mul(420.0), sub(11.5, at.y.sub(0.5).mul(120.0)))), () => {
              c.assign(GOLD.mul(0.75));
            });
          });
        })
        .ElseIf(vGarb.greaterThan(8.5).and(vGarb.lessThan(9.5)), () => {
          c.mulAssign(add(0.55, mul(0.45, smoothstep(0.0, 0.015, at.y))));
          weave.assign(1.0);
        })
        .ElseIf(vGarb.greaterThan(9.5).and(vGarb.lessThan(10.5)), () => {
          const w = max(fwidth(at.x), 0.002);
          c.assign(select(hill, navy, mix(GOLD, navy, smoothstep(sub(0.045, w), add(0.045, w), abs(at.x.sub(0.25))))));
        });
      result.assign(c.mul(weave));
    });
    return result;
  },
  { vGarb: "float", vDye: "vec3", uCut: "float", at: "vec2", return: "vec3" },
);
