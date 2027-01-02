import {
  abs,
  add,
  cos,
  Fn,
  fract,
  fwidth,
  If,
  length,
  max,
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
import { beltAt } from "./cloth-service.ts";
import { pocketsAt, seamAt } from "./cloth-stitch.ts";

const WHITE = vec3(0.78, 0.77, 0.74);
const checkAt = Fn(
  ([p, back]: [Node<"vec2">, Node<"float">]) => {
    const CLOTH3 = vec3(0.01, 0.017, 0.03),
      THIN = vec3(0.3, 0.016, 0.018),
      PALER3 = vec3(0.17, 0.19, 0.19),
      GREENS = vec3(0.012, 0.044, 0.034);
    const q = fract(p.div(0.095)),
      e = fwidth(p.div(0.095));
    const clear = sub(1.0, smoothstep(0.12, 0.4, max(e.x, e.y)));
    const c = CLOTH3.toVar();
    const broad = smoothstep(0.17, 0.2, abs(q.sub(0.5)));
    c.assign(mix(c, GREENS, mul(0.35, sub(2.0, broad.x).sub(broad.y)).mul(clear)));
    const red = sub(1.0, smoothstep(vec2(0.012), vec2(0.012).add(e).add(0.006), abs(q.sub(0.5)))),
      pale = sub(1.0, smoothstep(vec2(0.006), vec2(0.006).add(e).add(0.005), abs(abs(q.sub(0.5)).sub(0.36))));
    c.assign(mix(c, THIN, clear.mul(0.75).mul(max(red.x, red.y))));
    c.assign(mix(c, PALER3, clear.mul(0.6).mul(max(pale.x, pale.y))));
    return mix(mix(CLOTH3, THIN, 0.07).add(0.008), c, clear).mul(
      mix(1.0, add(0.62, mul(0.38, smoothstep(-0.6, 0.7, cos(p.x.div(1.3).mul(6.2832).mul(20.0))))), back.mul(clear)),
    );
  },
  { p: "vec2", back: "float", return: "vec3" },
);
const bandJacket = ({
  c,
  x,
  y,
  e,
  at,
  DARK,
  GILT,
}: {
  c: Node<"vec3">;
  x: Node<"float">;
  y: Node<"float">;
  e: Node<"float">;
  at: Node<"vec2">;
  DARK: Node<"vec3">;
  GILT: Node<"vec3">;
}) => {
  c.mulAssign(
    mix(1.0, pocketsAt(x, y), select(y.greaterThan(1.0), 0.45, 0.0)).mul(
      sub(1.0, mul(0.45, seamAt(x.sub(0.02), 0.0016))),
    ),
  );
  If(y.greaterThan(1.1).and(y.lessThan(1.48)), () => {
    c.assign(mix(GILT, c, smoothstep(0.008, 0.01, length(vec2(x, mod(y.sub(1.1), 0.076).sub(0.038))))));
  });
  c.assign(
    mix(
      DARK,
      c,
      smoothstep(
        e.negate(),
        e,
        max(
          abs(abs(at.x.sub(0.5)).sub(0.25))
            .mul(1.05)
            .sub(0.028),
          sub(1.4, y),
        ),
      ),
    ),
  );
  c.assign(mix(c, DARK, smoothstep(sub(1.5, e), add(1.5, e), y)));
};
export const bandAt = Fn(
  ([vGarb, vDye, at]: [Node<"float">, Node<"vec3">, Node<"vec2">]) => {
    const DARK = vec3(0.008, 0.011, 0.026),
      GILT = vec3(0.6, 0.4, 0.12),
      HAIR = vec3(0.62, 0.58, 0.48);
    const c = vDye.toVar();
    const x = at.x.sub(0.5).mul(1.05),
      y = at.y.mul(2.0),
      e = max(fwidth(y), 0.001),
      weave = add(0.95, mul(0.05, sin(at.x.mul(900.0))).mul(sin(at.y.mul(1700.0)))).toVar();
    If(vGarb.lessThan(1.5), () => {
      bandJacket({ c, x, y, e, at, DARK, GILT });
    })
      .ElseIf(vGarb.lessThan(2.5), () => {
        c.assign(
          mix(c.mul(sub(1.0, mul(0.5, seamAt(y.sub(0.86), 0.003)))), DARK, smoothstep(sub(0.93, e), add(0.93, e), y)),
        );
      })
      .ElseIf(vGarb.lessThan(3.5), () => {
        const p = abs(vec2(x, y.sub(1.0)));
        c.assign(mix(DARK, GILT, seamAt(p.y.sub(0.017), 0.0045)));
        const box = max(p.x.sub(0.034), p.y.sub(0.026)),
          w = max(fwidth(y), 0.001);
        c.assign(
          mix(
            c,
            GILT.mul(sub(1.0, mul(0.45, seamAt(box.add(0.006), 0.0015)))),
            sub(1.0, smoothstep(w.negate(), w, box)),
          ),
        );
      })
      .ElseIf(vGarb.lessThan(4.5).and(at.y.lessThan(0.5)), () => {
        c.assign(checkAt(vec2(at.x.mul(1.3), y), smoothstep(0.17, 0.2, abs(at.x.sub(0.5)))));
      })
      .ElseIf(vGarb.lessThan(4.5), () => {
        const up = at.y.mul(2.0).sub(1.0),
          side = at.x.mul(2.0).sub(1.0),
          strand = add(0.78, mul(0.22, sin(at.x.mul(160.0).add(mul(3.0, sin(up.mul(5.0)))))).mul(sin(at.x.mul(71.0)))),
          w = max(fwidth(up), 0.004);
        c.assign(HAIR.mul(strand));
        const tail = max(
          abs(
            abs(side)
              .sub(0.4)
              .sub(mul(0.05, sub(0.6, up))),
          )
            .sub(0.15)
            .sub(mul(0.06, sub(0.6, up))),
          max(add(0.14, mul(0.04, sin(at.x.mul(90.0)))).sub(up), up.sub(0.66)),
        );
        c.assign(mix(vec3(0.01).mul(strand), c, smoothstep(w.negate(), w, tail)));
        const cone = max(abs(abs(side).sub(0.38)).sub(0.1), abs(up.sub(0.7)).sub(0.045));
        c.assign(mix(GILT, c, smoothstep(w.negate(), w, cone)));
        const lid = up.sub(0.82).add(mul(0.1, side).mul(side));
        c.assign(mix(c, vec3(0.01), smoothstep(w.negate(), w, lid)));
        c.assign(mix(c, GILT, seamAt(lid, 0.02)));
        weave.assign(1.0);
      })
      .ElseIf(vGarb.lessThan(5.5), () => {
        const in1 = abs(at.x.sub(0.5));
        c.assign(mix(DARK, WHITE, smoothstep(0.37, 0.4, in1).mul(sub(1.0, mul(0.8, seamAt(in1.sub(0.44), 0.008))))));
      })
      .ElseIf(vGarb.lessThan(6.5), () => {
        c.assign(vec3(0.007, 0.007, 0.009).mul(select(at.y.lessThan(0.06), 1.6, 1.0)));
      })
      .ElseIf(vGarb.lessThan(7.5), () => {
        c.assign(vec3(0.42, 0.01, 0.012));
        weave.assign(1.0);
      })
      .ElseIf(vGarb.greaterThan(8.5).and(vGarb.lessThan(9.5)), () => {
        const low1 = max(fwidth(at.y), 0.0008);
        c.assign(
          mix(
            vec3(0.006),
            WHITE.mul(sub(1.0, mul(0.25, seamAt(at.y.sub(0.055), 0.0012)))),
            smoothstep(sub(0.026, low1), add(0.026, low1), at.y),
          ),
        );
        weave.assign(1.0);
      })
      .ElseIf(vGarb.greaterThan(9.5).and(vGarb.lessThan(10.5)), () => {
        c.assign(DARK.mul(1.2).mul(add(0.8, mul(0.2, sin(at.x.mul(260.0))))));
      });
    return c.mul(weave);
  },
  { vGarb: "float", vDye: "vec3", at: "vec2", return: "vec3" },
);
const dressJacket = ({
  c,
  x,
  y,
  e,
  at,
  SHIRT,
  TIE,
  DULL,
}: {
  c: Node<"vec3">;
  x: Node<"float">;
  y: Node<"float">;
  e: Node<"float">;
  at: Node<"vec2">;
  SHIRT: Node<"vec3">;
  TIE: Node<"vec3">;
  DULL: Node<"vec3">;
}) => {
  c.mulAssign(pocketsAt(x, y));
  If(y.lessThan(1.27), () => {
    c.mulAssign(sub(1.0, mul(0.5, seamAt(x.sub(0.02), 0.0016))));
  });
  If(y.greaterThan(0.87).and(y.lessThan(1.27)), () => {
    c.assign(mix(DULL, c, smoothstep(0.0085, 0.0105, length(vec2(x, mod(y.sub(0.87), 0.1).sub(0.05))))));
  });
  c.assign(mix(DULL, c, smoothstep(0.0055, 0.0075, length(vec2(abs(x).sub(0.098), y.sub(1.274))))));
  c.mulAssign(
    sub(
      1.0,
      mul(
        0.4,
        seamAt(
          max(
            abs(abs(at.x.sub(0.5)).sub(0.25))
              .mul(1.05)
              .sub(0.03),
            sub(1.4, y),
          ),
          0.0018,
        ),
      ),
    ),
  );
  const open = abs(x)
      .sub(mul(0.3, y.sub(1.27)))
      .sub(mul(1.2, max(0.0, y.sub(1.46)))),
    lapel = open.sub(mul(0.052, smoothstep(1.27, 1.4, y))),
    notch = y.sub(1.435).add(mul(0.5, abs(x).sub(0.05)));
  If(y.greaterThan(1.27), () => {
    c.mulAssign(
      sub(
        1.0,
        mul(
          0.45,
          max(
            seamAt(lapel, 0.0018),
            select(lapel.lessThan(0.0).and(open.greaterThan(0.012)), seamAt(notch, 0.0018), 0.0),
          ),
        ),
      ),
    );
  });
  const under = mix(
    TIE,
    SHIRT.mul(
      sub(
        1.0,
        mul(
          0.35,
          seamAt(
            abs(x)
              .sub(0.028)
              .sub(mul(0.4, max(0.0, sub(1.49, y)))),
            0.0016,
          ),
        ),
      ),
    ),
    select(
      y.greaterThan(1.52),
      1.0,
      smoothstep(
        e.negate(),
        e,
        abs(x)
          .sub(0.017)
          .sub(mul(0.05, max(0.0, sub(1.47, y)))),
      ),
    ),
  );
  c.assign(mix(under, c, smoothstep(e.negate(), e, open)));
};
export const dressAt = Fn(
  ([vGarb, vDye, at]: [Node<"float">, Node<"vec3">, Node<"vec2">]) => {
    const SHIRT = vec3(0.5, 0.53, 0.42),
      TIE = vec3(0.01, 0.013, 0.012),
      DULL = vec3(0.42, 0.33, 0.16);
    const c = vDye.toVar();
    const x = at.x.sub(0.5).mul(1.05),
      y = at.y.mul(2.0),
      e = max(fwidth(y), 0.001),
      weave = add(0.94, mul(0.06, sin(at.x.mul(900.0))).mul(sin(at.y.mul(1700.0)))).toVar();
    If(vGarb.lessThan(1.5), () => {
      dressJacket({ c, x, y, e, at, SHIRT, TIE, DULL });
    })
      .ElseIf(vGarb.lessThan(2.5), () => {
        c.mulAssign(sub(1.0, mul(0.4, seamAt(y.sub(0.86), 0.004))));
      })
      .ElseIf(vGarb.lessThan(3.5), () => {
        c.assign(beltAt(at));
      })
      .ElseIf(vGarb.greaterThan(5.5).and(vGarb.lessThan(6.5)), () => {
        c.assign(mix(vec3(0.006), c.mul(0.85), smoothstep(0.24, 0.27, at.y)));
      })
      .ElseIf(vGarb.greaterThan(7.5).and(vGarb.lessThan(8.5)), () => {
        c.assign(WHITE);
      })
      .ElseIf(vGarb.greaterThan(8.5).and(vGarb.lessThan(9.5)), () => {
        c.mulAssign(add(0.55, mul(0.45, smoothstep(0.0, 0.015, at.y))));
        weave.assign(1.0);
      })
      .ElseIf(vGarb.greaterThan(9.5).and(vGarb.lessThan(10.5)), () => {
        c.assign(vec3(0.0095, 0.0145, 0.0125));
      });
    return c.mul(weave);
  },
  { vGarb: "float", vDye: "vec3", at: "vec2", return: "vec3" },
);
