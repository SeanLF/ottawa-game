import { leafAt } from "./cloth-stitch.ts";
import type { Node } from "three/webgpu";

import {
  vec3,
  dot,
  sin,
  fract,
  Fn,
  floor,
  mul,
  sub,
  vec2,
  mix,
  float,
  fwidth,
  max,
  step,
  select,
  abs,
  distance,
  smoothstep,
  clamp,
  add,
  If,
  min,
  length,
  vec4,
  mod,
} from "three/tsl";
const TONES = vec3(0.3, 0.59, 0.11);
const lotAt = Fn(
  ([p]: [Node<"vec3">]) => {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))).mul(43758.5453));
  },
  { p: "vec3", return: "float" },
);
export const mottle = Fn(
  ([p]: [Node<"vec3">]) => {
    const i = floor(p),
      f = fract(p).toVar();
    f.assign(f.mul(f).mul(sub(3.0, mul(2.0, f))));
    const o = vec2(0.0, 1.0);
    return mix(
      mix(mix(lotAt(i), lotAt(i.add(o.yxx)), f.x), mix(lotAt(i.add(o.xyx)), lotAt(i.add(o.yyx)), f.x), f.y),
      mix(mix(lotAt(i.add(o.xxy)), lotAt(i.add(o.yxy)), f.x), mix(lotAt(i.add(o.xyy)), lotAt(i.add(o.yyy)), f.x), f.y),
      f.z,
    );
  },
  { p: "vec3", return: "float" },
);
const tears = ({
  vSpot,
  vFate,
  vFace,
  vGarb,
  uCut,
  grown,
  body,
  head,
  cloth,
  side,
  rag,
  px,
}: {
  vSpot: Node<"vec3">;
  vFate: Node<"vec3">;
  vFace: Node<"vec3">;
  vGarb: Node<"float">;
  uCut: Node<"float">;
  grown: Node<"float">;
  body: Node<"bool">;
  head: Node<"bool">;
  cloth: Node<"bool">;
  side: Node<"float">;
  rag: Node<"float">;
  px: Node<"float">;
}) => {
  const rip = float(0.0).toVar(),
    edge = float(9.0).toVar(),
    hanging = step(3.5, vGarb).mul(step(vGarb, 5.5));
  If(grown.greaterThan(0.5).and(body.and(head.not()).or(cloth.and(hanging.lessThan(0.5)))), () => {
    const leg = vSpot.y.sub(add(0.42, mul(0.3, vFate.y))).sub(mul(0.16, rag)),
      legs = select(vGarb.lessThan(0.5).or(vGarb.greaterThan(9.5)), 1.0, 0.0);
    If(
      legs
        .greaterThan(0.5)
        .and(vSpot.x.mul(side).greaterThan(0.0))
        .and(abs(vSpot.x).lessThan(0.34))
        .and(vSpot.y.greaterThan(0.115)),
      () => {
        edge.assign(min(edge, leg));
      },
    );
    const thin = body.or(uCut.greaterThan(8.5));
    const arm = add(0.41, mul(0.1, vFate.y)).add(mul(0.07, rag)).sub(vSpot.x.mul(side.negate()));
    If(thin.and(vGarb.lessThan(2.6)).and(vSpot.y.greaterThan(0.85)), () => {
      edge.assign(min(edge, arm));
    });
    If(abs(vSpot.x).lessThan(0.26).and(vSpot.y.greaterThan(0.82)), () => {
      const behind = vFace.z.lessThan(-0.045);
      const p = select(
        behind,
        vec2(vSpot.x.sub(side.mul(0.03)), vSpot.y.sub(1.27)),
        vec2(vSpot.x.add(side.mul(0.07)), vSpot.y.sub(1.09)),
      ).toVar();
      p.assign(vec2(p.x.mul(0.88).add(p.y.mul(0.48).mul(side)), p.y.mul(0.88).sub(p.x.mul(0.48).mul(side))));
      edge.assign(
        min(
          edge,
          length(p.div(select(behind, vec2(0.175, 0.062), vec2(0.115, 0.045))))
            .sub(1.0)
            .mul(0.06)
            .add(mul(0.05, rag)),
        ),
      );
      If(behind, () => {
        edge.assign(
          min(
            edge,
            length(p.sub(vec2(0.02, -0.16)).div(vec2(0.12, 0.03)))
              .sub(1.0)
              .mul(0.05)
              .add(mul(0.04, rag)),
          ),
        );
      });
    });
    rip.assign(sub(1.0, smoothstep(px.negate(), px, edge)));
  });
  return vec2(edge, rip);
};
const deadFace = ({
  head,
  c,
  vFace,
  vFate,
  vSpot,
  grown,
  front,
  px,
  shines,
  side,
  rag,
  at,
  edge,
  hair,
  fine,
}: {
  head: Node<"bool">;
  c: Node<"vec3">;
  vFace: Node<"vec3">;
  vFate: Node<"vec3">;
  vSpot: Node<"vec3">;
  grown: Node<"float">;
  front: Node<"float">;
  px: Node<"float">;
  shines: Node<"float">;
  side: Node<"float">;
  rag: Node<"float">;
  at: Node<"vec3">;
  edge: Node<"float">;
  hair: Node<"bool">;
  fine: Node<"float">;
}) => {
  If(head, () => {
    const eye = vec2(abs(vFace.x).sub(mix(0.0245, 0.031, grown)), vFace.y.add(0.04));
    const ring = length(eye.mul(vec2(0.82, 1.0))),
      hollow = length(vec2(abs(vFace.x), vFace.y).sub(vec2(0.041, -0.088)).mul(vec2(1.3, 0.8)));
    c.mulAssign(sub(1.0, front.mul(0.55).mul(sub(1.0, smoothstep(0.008, 0.026, hollow)))));
    c.assign(mix(c, vec3(0.013, 0.007, 0.01), front.mul(0.95).mul(sub(1.0, smoothstep(0.013, add(0.031, px), ring)))));
    const wideness = max(0.0085, mul(0.95, px));
    shines.assign(front.mul(sub(1.0, smoothstep(wideness.sub(px.mul(0.5)), wideness.add(px.mul(0.5)), ring))));
    c.assign(mix(c, mix(vec3(0.7, 0.7, 0.52), vec3(0.02), sub(1.0, smoothstep(0.0022, 0.0034, ring))), shines));
    const mouth = length(vec2(vFace.x.mul(0.75), vFace.y.add(mix(0.092, 0.107, grown))));
    c.assign(mix(c, vec3(0.02, 0.008, 0.009), front.mul(0.75).mul(sub(1.0, smoothstep(0.008, 0.019, mouth)))));
  });
  If(grown.greaterThan(0.5), () => {
    const runs = smoothstep(0.48, 0.62, mottle(vec3(vFace.x.mul(95.0), vFace.y.mul(7.0), vFate.x.mul(9.0)))),
      wet = float(0.0).toVar();
    If(vFace.z.greaterThan(0.0), () => {
      wet.assign(
        sub(1.0, smoothstep(0.02, 0.044, length(vec2(vFace.x.mul(0.72), vFace.y.add(0.114))).add(mul(0.03, rag)))),
      );
      wet.assign(
        max(
          wet,
          runs
            .mul(step(abs(vFace.x), 0.042))
            .mul(step(vFace.y, -0.105))
            .mul(step(-0.3, vFace.y)),
        ),
      );
    });
    If(vFace.z.greaterThan(-0.03).and(head.not()), () => {
      wet.assign(
        max(
          wet,
          sub(
            1.0,
            smoothstep(
              0.075,
              0.15,
              length(
                vec2(vSpot.x.sub(mul(0.02, side)), vSpot.y.sub(1.37).mul(select(vSpot.y.lessThan(1.37), 0.6, 1.1))),
              ).add(mul(0.1, rag)),
            ),
          ),
        ),
      );
    });
    wet.assign(max(wet, mul(0.92, smoothstep(0.5, 0.57, abs(vSpot.x).add(mul(0.1, rag))))));
    wet.assign(
      max(
        wet,
        mul(0.85, smoothstep(0.66, 0.74, mottle(at.mul(11.0).add(5.0))))
          .mul(step(0.5, vSpot.y))
          .mul(step(vSpot.y, 1.3)),
      ),
    );
    wet.assign(max(wet, mul(0.8, sub(1.0, smoothstep(0.004, 0.024, abs(edge.add(0.01)))))));
    If(hair, () => {
      wet.mulAssign(0.4);
    });
    c.assign(mix(c, mix(vec3(0.085, 0.005, 0.0045), vec3(0.15, 0.0085, 0.007), fine), wet));
  });
};
export const deadAt = Fn(
  ([had, cheek, about, vSpot, vFace, vFate, vMapUv, vGarb, uCut, vIll]: [
    Node<"vec3">,
    Node<"vec3">,
    Node<"float">,
    Node<"vec3">,
    Node<"vec3">,
    Node<"vec3">,
    Node<"vec2">,
    Node<"float">,
    Node<"float">,
    Node<"float">,
  ]) => {
    const shines = float(0.0).toVar();
    const own = dot(cheek, TONES),
      light = dot(had, TONES),
      px = max(fwidth(vFace.y), 0.0004),
      front = step(0.0, vFace.z),
      side = select(vFate.x.lessThan(0.5), 1.0, -1.0),
      grown = vFate.z;
    const at = vSpot.add(vFate.xyx.mul(3.0));
    const fine = mottle(at.mul(42.0)),
      wide = mottle(at.mul(13.0)),
      rag = mottle(at.mul(vec3(46.0, 17.0, 46.0))).sub(0.5);
    const body = vGarb.lessThan(0.1),
      head = body.and(vMapUv.x.greaterThan(0.6667)),
      hair = vGarb.greaterThan(0.1).and(vGarb.lessThan(0.5)),
      cloth = vGarb.greaterThan(0.5).and(vGarb.lessThan(5.5)).or(vGarb.greaterThan(9.5));
    const mine = had.div(had.r.add(had.g).add(had.b).add(0.002)),
      his = cheek.div(cheek.r.add(cheek.g).add(cheek.b).add(0.002));
    const share = light.div(max(own, 0.01));
    const skin = select(
      body.not(),
      0.0,
      select(
        head.or(abs(vSpot.x).greaterThan(0.575)),
        1.0,
        sub(1.0, smoothstep(0.05, 0.11, distance(mine, his)))
          .mul(smoothstep(0.22, 0.42, share))
          .mul(sub(1.0, smoothstep(1.9, 2.6, share))),
      ),
    );
    const fold = clamp(light.div(max(about, 0.01)), 0.55, 1.35);
    const grey = mix(vec3(0.135, 0.165, 0.12), vec3(0.33, 0.4, 0.285), smoothstep(0.04, 0.32, own)).toVar();
    grey.assign(mix(grey, grey.mul(vec3(0.5, 0.34, 0.46)), mul(0.85, smoothstep(0.56, 0.74, wide))));
    grey.assign(mix(grey, grey.mul(vec3(1.35, 1.25, 0.8)), mul(0.55, smoothstep(0.58, 0.8, fine))));
    grey.mulAssign(add(0.82, mul(0.36, fine)));
    const c = mix(had, vec3(light).mul(vec3(1.06, 1.0, 0.86)), 0.42)
      .mul(0.7)
      .toVar();
    If(hair, () => {
      c.assign(
        mix(had, vec3(light).mul(vec3(0.95, 0.96, 0.85)), 0.65)
          .mul(0.65)
          .add(mul(0.03, smoothstep(0.5, 0.8, fine))),
      );
    });
    const dirt = max(
      mul(0.75, smoothstep(0.45, 0.78, mottle(at.mul(8.0)))),
      mul(0.8, smoothstep(0.75, 0.05, vSpot.y.add(mul(0.25, wide.sub(0.5))))),
    );
    If(hair.not(), () => {
      c.assign(
        mix(
          c,
          vec3(0.042, 0.034, 0.024).mul(add(0.7, mul(0.6, fine))),
          dirt.mul(select(skin.greaterThan(0.5), 0.25, 0.8)),
        ),
      );
    });
    const torn = tears({ vSpot, vFate, vFace, vGarb, uCut, grown, body, head, cloth, side, rag, px });
    const { x: edge, y: rip } = torn;
    const bare = grey.mul(add(0.75, mul(0.25, smoothstep(0.0, -0.035, edge))));
    c.assign(mix(c, grey.mul(fold), skin));
    c.assign(mix(c, bare, rip.mul(sub(1.0, skin))));
    c.mulAssign(sub(1.0, mul(0.75, sub(1.0, skin)).mul(sub(1.0, smoothstep(0.002, add(0.01, px), abs(edge))))));
    deadFace({ head, c, vFace, vFate, vSpot, grown, front, px, shines, side, rag, at, edge, hair, fine });
    return vec4(mix(had, c, vIll), shines);
  },
  {
    had: "vec3",
    cheek: "vec3",
    about: "float",
    vSpot: "vec3",
    vFace: "vec3",
    vFate: "vec3",
    vMapUv: "vec2",
    vGarb: "float",
    uCut: "float",
    vIll: "float",
    return: "vec4",
  },
);
export const cheekAt = Fn(
  ([paint, at]: [Node<"vec3">, Node<"vec2">]) => {
    const cheek = at.sub(vec2(0.66667, 0)).mul(vec2(3, 2));
    const leaf = leafAt(vec2(abs(cheek.x.sub(0.5)).sub(0.095).mul(330), add(11.5, cheek.y.sub(0.4).mul(300))));
    return cheek.y
      .lessThan(0.6)
      .and(leaf)
      .select(mix(paint, vec3(0.5, 0.012, 0.018), 0.85), paint);
  },
  { paint: "vec3", at: "vec2", return: "vec3" },
);
export const athleticAt = Fn(
  ([paint_immutable, cheek, around1, vMapUv, vRest, vDye, vSwim, vGarb]: [
    Node<"vec3">,
    Node<"vec3">,
    Node<"vec3">,
    Node<"vec2">,
    Node<"vec2">,
    Node<"vec3">,
    Node<"float">,
    Node<"float">,
  ]) => {
    const paint = paint_immutable.toVar();
    If(vSwim.greaterThan(7.5).and(vGarb.lessThan(0.1)).and(vMapUv.x.lessThan(0.6667)), () => {
      const x = vRest.x,
        y = vRest.y.mul(1.65),
        soft1 = fwidth(y).add(0.003),
        sleeve = x.sub(0.21).mul(0.72).sub(y.sub(1.43).mul(0.69));
      const arm1 = x.greaterThan(0.24).and(y.greaterThan(0.7));
      const dye = vDye.toVar();
      const fold = clamp(dot(paint, vec3(0.33)).div(max(dot(around1, vec3(0.33)), 0.01)), 0.72, 1.2);
      const PALE1 = vec3(0.8, 0.79, 0.76);
      If(arm1, () => {
        dye.assign(mix(dye, PALE1, smoothstep(sub(0.3, soft1), add(0.3, soft1), sleeve)));
      }).Else(() => {
        dye.assign(mix(dye, PALE1, sub(1.0, smoothstep(sub(0.4, soft1), add(0.4, soft1), y.add(mul(0.1, x))))));
        const belt1 = abs(y.sub(0.985));
        dye.assign(mix(dye, PALE1, sub(1.0, smoothstep(sub(0.026, soft1), add(0.026, soft1), belt1))));
        If(x.lessThan(0.17).and(leafAt(vec2(x.mul(62.0), sub(11.5, y.sub(1.255).mul(62.0))))), () => {
          dye.assign(PALE1);
        });
      });
      const neck1 = sub(1.0, smoothstep(0.075, 0.083, x)).mul(
        smoothstep(sub(1.495, soft1), add(1.495, soft1), y.add(mul(0.35, x))),
      );
      paint.assign(mix(dye.mul(add(0.55, mul(0.45, fold))), paint, neck1));
    })
      .ElseIf(vSwim.greaterThan(2.5).and(vGarb.lessThan(0.1)), () => {
        If(vMapUv.x.lessThan(0.6667), () => {
          const x = vRest.x,
            y = vRest.y.mul(1.65),
            soft1 = fwidth(y).add(0.003),
            sleeve = x.sub(0.21).mul(0.72).sub(y.sub(1.43).mul(0.69)),
            on1 = smoothstep(sub(0.9, soft1), add(0.9, soft1), y)
              .mul(select(x.lessThan(0.26), 1.0, sub(1.0, smoothstep(sub(0.23, soft1), add(0.23, soft1), sleeve))))
              .mul(
                sub(
                  1.0,
                  sub(1.0, smoothstep(0.08, 0.088, x)).mul(
                    smoothstep(sub(1.455, soft1), add(1.455, soft1), y.add(mul(0.35, x))),
                  ),
                ),
              );
          const dye = vDye.toVar();
          const fold = clamp(dot(paint, vec3(0.33)).div(max(dot(around1, vec3(0.33)), 0.01)), 0.72, 1.2);
          If(
            mod(vSwim, 2.0)
              .lessThan(0.5)
              .and(x.lessThan(0.13))
              .and(leafAt(vec2(x.mul(78.0), sub(11.5, y.sub(1.24).mul(78.0))))),
            () => {
              dye.assign(select(vDye.g.greaterThan(0.4), vec3(0.5, 0.01, 0.016), vec3(0.8, 0.79, 0.76)));
            },
          );
          paint.assign(mix(paint, dye.mul(add(0.55, mul(0.45, fold))), on1));
        }).ElseIf(vSwim.greaterThan(4.5), () => {
          paint.assign(cheekAt(paint, vMapUv));
        });
      })
      .ElseIf(vSwim.greaterThan(0.5).and(vGarb.lessThan(0.1)).and(vMapUv.x.lessThan(0.6667)), () => {
        const fold = clamp(dot(paint, vec3(0.33)).div(max(dot(around1, vec3(0.33)), 0.01)), 0.8, 1.15),
          soft1 = fwidth(vRest.y).add(0.003),
          wide1 = fwidth(vRest.x).add(0.004);
        const trunks = smoothstep(sub(0.375, soft1), add(0.375, soft1), vRest.y).mul(
            sub(1.0, smoothstep(sub(0.605, soft1), add(0.605, soft1), vRest.y)),
          ),
          whole = smoothstep(sub(0.505, soft1), add(0.505, soft1), vRest.y.add(vRest.x.mul(-0.25)))
            .mul(sub(1.0, smoothstep(sub(0.8, soft1), add(0.8, soft1), vRest.y)))
            .mul(sub(1.0, smoothstep(sub(0.185, wide1), add(0.185, wide1), vRest.x))),
          on1 = select(vSwim.greaterThan(1.5), whole, trunks.mul(sub(1.0, smoothstep(0.29, 0.3, vRest.x))));
        paint.assign(mix(cheek.mul(fold), vDye.mul(add(0.7, mul(0.3, fold))), on1));
      });
    return paint;
  },
  {
    paint: "vec3",
    cheek: "vec3",
    around1: "vec3",
    vMapUv: "vec2",
    vRest: "vec2",
    vDye: "vec3",
    vSwim: "float",
    vGarb: "float",
    return: "vec3",
  },
);
export const agedAt = Fn(
  ([paint_immutable, mild, vMapUv, vGarb]: [Node<"vec3">, Node<"vec3">, Node<"vec2">, Node<"float">]) => {
    const paint = paint_immutable.toVar();
    If(
      vGarb
        .greaterThan(0.03)
        .and(vGarb.lessThan(0.1))
        .or(vGarb.greaterThan(0.3).and(vGarb.lessThan(0.5))),
      () => {
        const TONES3 = vec3(0.3, 0.59, 0.11);
        const light = dot(paint, TONES3),
          lock = light.div(max(0.004, dot(mild, TONES3))),
          share = float(1.0).toVar();
        const q = vec2(vMapUv.x.sub(0.6667).mul(3.0), vMapUv.y.mul(2.0));
        If(vGarb.lessThan(0.1), () => {
          share.assign(
            select(
              q.x
                .lessThan(0.0)
                .or(q.y.greaterThan(1.0))
                .or(q.y.greaterThan(0.56).and(q.x.lessThan(0.48))),
              0.0,
              sub(1.0, smoothstep(0.08, 0.16, light)).mul(
                smoothstep(0.9, 1.1, length(q.sub(vec2(0.5, 0.34)).div(0.17))),
              ),
            ),
          );
        });
        paint.assign(mix(paint, vec3(0.41, 0.4, 0.39).mul(clamp(add(0.45, mul(0.5, lock)), 0.3, 1.5)), share));
      },
    );
    return paint;
  },
  { paint: "vec3", mild: "vec3", vMapUv: "vec2", vGarb: "float", return: "vec3" },
);
