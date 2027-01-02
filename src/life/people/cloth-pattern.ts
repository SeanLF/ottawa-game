import type { Node } from "three/webgpu";

import {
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
  select,
  vec2,
  sin,
  add,
  length,
  floor,
  exp2,
} from "three/tsl";

import { festiveAt, robeAt } from "./cloth-costume.ts";
import { quiltAt, seamAt } from "./cloth-stitch.ts";
import { fieldAt, guardAt, sergeAt } from "./cloth-service.ts";
import { bandAt, dressAt } from "./cloth-dress.ts";
import { dutyAt } from "./cloth-duty.ts";
import { gownAt, suitAt } from "./cloth-period.ts";
import { brightAt, hockeyAt, tacticalAt, turnoutAt } from "./cloth-special.ts";
export const clothAt = Fn(
  ([vGarb, vDye, vTwo, uCut, at]: [Node<"float">, Node<"vec3">, Node<"vec4">, Node<"float">, Node<"vec2">]) => {
    const result = vec3().toVar();
    Loop(1, () => {
      If(uCut.greaterThan(24.5), () => {
        result.assign(
          uCut.greaterThan(26.5).select(robeAt(vGarb, vDye, vTwo, at), festiveAt(vGarb, vDye, vTwo, uCut, at)),
        );
        Break();
      });
      If(uCut.greaterThan(22.5).and(uCut.lessThan(23.5)), () => {
        result.assign(fieldAt(vGarb, vDye, at));
        Break();
      });
      If(uCut.greaterThan(21.5).and(uCut.lessThan(22.5)), () => {
        result.assign(bandAt(vGarb, vDye, at));
        Break();
      });
      If(uCut.greaterThan(20.5).and(uCut.lessThan(21.5)), () => {
        result.assign(tacticalAt(vGarb, vDye, at));
        Break();
      });
      If(uCut.greaterThan(19.5).and(uCut.lessThan(20.5)), () => {
        result.assign(turnoutAt(vGarb, vDye, at));
        Break();
      });
      If(uCut.greaterThan(18.5), () => {
        result.assign(hockeyAt(vGarb, vDye, vTwo, uCut, at));
        Break();
      });
      If(uCut.greaterThan(16.5), () => {
        result.assign(brightAt(vGarb, vDye, vTwo, uCut, at));
        Break();
      });
      If(uCut.greaterThan(15.5), () => {
        result.assign(suitAt(vGarb, vDye, vTwo, uCut, at));
        Break();
      });
      If(uCut.greaterThan(13.5), () => {
        result.assign(gownAt(vGarb, vDye, vTwo, uCut, at));
        Break();
      });
      If(uCut.greaterThan(8.5), () => {
        result.assign(suitAt(vGarb, vDye, vTwo, uCut, at));
        Break();
      });
      If(uCut.greaterThan(5.5), () => {
        result.assign(dutyAt(vGarb, vDye, uCut, at));
        Break();
      });
      If(uCut.greaterThan(4.5), () => {
        result.assign(dressAt(vGarb, vDye, at));
        Break();
      });
      If(uCut.greaterThan(3.5), () => {
        result.assign(guardAt(vGarb, vDye, at));
        Break();
      });
      If(uCut.greaterThan(2.5), () => {
        result.assign(sergeAt(vGarb, vDye, at));
        Break();
      });
      const c = vDye.toVar();
      const x = at.x.sub(0.5).mul(1.05),
        y = at.y.mul(2.0),
        weave = add(0.96, mul(0.04, sin(at.x.mul(900.0))).mul(sin(at.y.mul(1700.0))));
      If(vGarb.lessThan(1.5), () => {
        c.mulAssign(sub(1.0, mul(0.6, seamAt(x, 0.004))).sub(mul(0.28, seamAt(abs(x).sub(0.035), 0.0025))));
        If(uCut.greaterThan(1.5), () => {
          const b = vec2(abs(x).sub(0.055), fract(y.div(0.13)).sub(0.5).mul(0.13));
          If(y.greaterThan(0.78).and(y.lessThan(1.36)), () => {
            c.assign(mix(vDye.mul(0.25), c, smoothstep(0.009, 0.013, length(b))));
          });
        });
        const q = vec2(abs(x).sub(0.15), y.sub(0.86));
        const edge = max(abs(q.x).sub(0.065), abs(q.y).sub(0.075));
        c.mulAssign(sub(1.0, select(uCut.lessThan(0.5), 0.3, 0.0).mul(seamAt(edge, 0.003))));
      });
      const quilt = quiltAt(vGarb, uCut, at);
      If(quilt.greaterThanEqual(0.0), () => {
        c.mulAssign(mix(1.0, 0.6, smoothstep(0.72, 1.0, quilt)));
      });
      If(vGarb.greaterThan(3.5).and(vGarb.lessThan(4.5)), () => {
        c.mulAssign(
          add(0.75, mul(0.5, fract(sin(dot(floor(at.mul(vec2(24.0, 160.0))), vec2(12.98, 78.23))).mul(43758.5)))),
        );
      });
      If(vGarb.greaterThan(4.5).and(vGarb.lessThan(5.5)), () => {
        c.mulAssign(add(0.82, mul(0.18, smoothstep(0.2, 0.5, abs(fract(at.y.mul(26.0)).sub(0.5))))));
      });
      If(vGarb.greaterThan(5.5).and(vGarb.lessThan(6.5)), () => {
        c.mulAssign(
          add(0.78, mul(0.22, smoothstep(0.1, 0.45, abs(fract(at.x.mul(44.0)).sub(0.5))))).sub(
            mul(0.25, seamAt(at.y.sub(0.18), 0.012)),
          ),
        );
      });
      If(vGarb.greaterThan(6.5).and(vGarb.lessThan(7.5)), () => {
        c.assign(c.mul(0.7).add(0.18));
      });
      If(vGarb.greaterThan(8.5).and(vGarb.lessThan(9.5)), () => {
        c.assign(mix(vec3(0.012), c, smoothstep(0.006, 0.011, at.y)));
      });
      result.assign(c.mul(weave));
    });
    return result;
  },
  { vGarb: "float", vDye: "vec3", vTwo: "vec4", uCut: "float", at: "vec2", return: "vec3" },
);
export const paler = Fn(
  ([c]: [Node<"vec3">]) => {
    const wide = c.r.sub(c.b),
      hue = c.g.sub(c.b).div(max(wide, 0.0001)),
      much = mul(0.38, smoothstep(0.02, 0.14, hue))
        .mul(sub(1.0, smoothstep(0.45, 0.7, hue)))
        .mul(smoothstep(0.25, 0.5, wide.div(max(c.r, 0.001))));
    const to = c.mul(exp2(much.mul(vec3(0.0, 0.35, 1.0))));
    const L = vec3(0.2126, 0.7152, 0.0722);
    return to.mul(dot(c, L)).div(max(dot(to, L), 0.0001));
  },
  { c: "vec3", return: "vec3" },
);
