import * as THREE from "three";
import {
  cameraViewMatrix,
  Fn,
  faceDirection,
  float,
  If,
  mix,
  normalGeometry,
  normalViewGeometry,
  positionGeometry,
  positionView,
  smoothstep,
  type texture,
  uniformArray,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { now } from "../../base/drawing/shader-nodes/frame-uniforms.ts";
import { type Parts, type Placed, Surface } from "../../base/drawing/shader-nodes/surface-material.ts";
import { lamps } from "../../place/street/props/fire-light.ts";
import { fitted, flat, type Marks } from "./cloth.ts";
import { agedAt, athleticAt, cheekAt, deadAt, mottle } from "./cloth-effects.ts";
import { clothAt, paler } from "./cloth-pattern.ts";
import { hideOf, quiltAt } from "./cloth-stitch.ts";
import type { Features } from "./expression.ts";
import { face, type HeadOf } from "./face.ts";

type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const HAIR = [0.2, 0.4] as const;
const hearths = uniformArray<"vec4">(lamps.value, "vec4");

export const dull = (way: V3) => {
  const dark = now.night.mul(1.6).clamp(0.12, 1),
    day = way.y.mul(0.18).add(0.62, way.x.abs().mul(0.62), way.z.max(0).mul(0.34)),
    warm = way.y.mul(0.34).add(0.74, way.z.mul(0.14));
  return vec3(0.72, 0.8, 0.9)
    .mul(now.night.oneMinus(), day)
    .add(vec3(0.8, 0.76, 0.66).mul(dark, warm))
    .mul(0.62);
};

type F = Node<"float">;
type Map = ReturnType<typeof texture<"vec4">>;
type Fitted = ReturnType<typeof fitted>;
type Face = ReturnType<typeof face>;
type Pose = (p: V3, n: V3, garb: F, puff: F, hair: Node<"bool">) => Placed;
interface Person {
  map: Map;
  wear: V4;
  skull: V3;
  cut: F;
  pose: Pose;
  marks?: () => Marks;
  adjust?: (p: V3, n: V3) => { p: V3; n: V3 };
  head?: HeadOf | null;
  detail?: Features;
  beast?: boolean;
  glow?: boolean;
  cabin?: boolean;
}

const clothPaint = ({
  map,
  fit,
  skull,
  wear,
  features,
  beast,
}: {
  map: Map;
  fit: Fitted;
  skull: V3;
  wear: V4;
  features: Face | null;
  beast: boolean;
}) => {
  const at = uv(),
    sample = map.sample(at),
    [garb, ill, swim, facePaint] = [fit.bits.x, fit.bits.y, fit.bits.z.mod(4), fit.bits.z.greaterThan(3.5)],
    rest = fit.position,
    spot = rest.mul(float(1.7).div(skull.y)),
    fate = flat(
      vec3(
        wear.xyz
          .dot(vec3(0.0127, 0.0311, 0.0719))
          .sin()
          .mul(4375.85)
          .fract(),
        wear.xyz
          .dot(vec3(0.0269, 0.0183, 0.0243))
          .sin()
          .mul(2751.32)
          .fract(),
        skull.y.greaterThanEqual(1.5).select(float(1), float(0)),
      ),
    ),
    mild = map.sample(at).level(float(4)).rgb,
    cheek = map.sample(vec2(0.835, 0.235)).level(float(5)).rgb,
    torn = ill
      .greaterThan(0.6)
      .and(garb.greaterThan(3.5))
      .and(garb.lessThan(4.5))
      .and(fit.dye.w.greaterThan(13.5))
      .and(
        spot.y.lessThan(
          mottle(vec3(spot.x.mul(26), fate.x.mul(7), spot.z.mul(26)))
            .mul(0.17)
            .add(0.05),
        ),
      ),
    bareArm = garb.equal(15),
    wearCloth = garb.greaterThan(0.5).and(bareArm.not()),
    printed = Fn(() => {
      const color = sample.rgb.toVar(),
        fire = float(0).toVar();
      if (beast) color.assign(hideOf(garb, fit.dye.rgb, fit.rest, ill, color));
      else {
        If(wearCloth, () => {
          color.assign(clothAt(garb, fit.dye.rgb, fit.accent, fit.dye.w, at));
        }).Else(() => {
          color.assign(paler(bareArm.select(cheek, color)));
        });
        If(wearCloth.not(), () => {
          color.assign(agedAt(color, mild, at, garb));
        });
        If(ill.greaterThan(0), () => {
          const dead = deadAt(
            color,
            cheek,
            mild.dot(vec3(0.3, 0.59, 0.11)),
            spot,
            rest.sub(skull),
            fate,
            at,
            garb,
            fit.dye.w,
            ill,
          ).toVar();
          color.assign(dead.rgb);
          fire.assign(dead.a);
        });
        If(facePaint.and(garb.lessThan(0.1)).and(at.x.greaterThan(0.6667)), () => {
          color.assign(cheekAt(color, at));
        });
        If(swim.greaterThan(0.5), () => {
          color.assign(
            athleticAt(color, paler(cheek), map.sample(at).level(float(5)).rgb, at, fit.rest, fit.dye.rgb, swim, garb),
          );
        });
      }
      return vec4(features ? features.tone(color).mul(features.open) : color, fire);
    })();
  return { sample, printed, torn, wearCloth };
};
const lighting = (printed: V4, faced: V3, aboard: F, glow: boolean) => {
  const lit = Fn(() => {
    const sum = vec3(0).toVar();
    for (const k of lamps.value.keys()) {
      const lamp = hearths.element(k),
        d = cameraViewMatrix.mul(vec4(lamp.xyz, 1)).xyz.sub(positionView),
        q = d.dot(d),
        facing = faced.dot(d).div(q.add(0.0001).sqrt()).max(0);
      sum.addAssign(
        vec3(1, 0.66, 0.36).mul(
          lamp.w,
          facing.mul(0.65).add(0.35),
          smoothstep(16, 64, q).oneMinus().div(q.mul(0.4).add(1)),
        ),
      );
    }
    return printed.rgb
      .mul(mix(sum, dull(faced), aboard))
      .add(vec3(0.95, 0.88, 0.46).mul(printed.a, now.night.mul(1.5).add(0.1)))
      .add(glow ? vec3(1.1, 0.215, 0.012) : vec3(0));
  })();
  return lit;
};
export const outward = (normal: V3, kind: Node<"float">): V3 =>
  normal.mul(kind.greaterThan(HAIR[0]).and(kind.lessThan(HAIR[1])).select(float(1), faceDirection));
const surfaceNormal = (fit: Fitted, features: Face | null, wearCloth: Node<"bool">) => {
  const at = uv(),
    garb = fit.bits.x,
    normal = features?.normal ?? normalViewGeometry,
    quilt = quiltAt(garb, fit.dye.w, at),
    up = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz,
    seam = quilt
      .greaterThanEqual(0)
      .and(wearCloth)
      .select(
        at.y
          .mul(2 / 0.068)
          .fract()
          .sub(0.5)
          .mul(0.9),
        float(0),
      ),
    faced = outward(normal.add(up.mul(seam)).normalize(), fit.bits.x);
  return faced;
};
const personParts = ({
  map,
  wear,
  skull,
  cut,
  pose,
  marks,
  adjust,
  head,
  detail,
  beast = false,
  glow = false,
  cabin = false,
}: Person): Parts => {
  const fit = fitted(wear, skull, cut, Boolean(detail), marks),
    shape = () => {
      const start = detail?.shape() ?? { p: positionGeometry, n: normalGeometry },
        { p, n } = adjust?.(start.p, start.n) ?? start,
        rest = detail ? fit.hat.and(detail.kind.x.greaterThan(0.5)).select(detail.press(p, skull), p) : fit.fit(p);
      return pose(rest, fit.comb(n), fit.garb, fit.puff, fit.hair);
    },
    features = head ? face(map, fit.bits, head, detail) : null,
    { sample, printed, torn, wearCloth } = clothPaint({ map, fit, skull, wear, features, beast }),
    faced = surfaceNormal(fit, features, wearCloth),
    aboard = cabin ? fit.bits.w.div(4).floor() : float(0),
    lit = lighting(printed, faced, aboard, glow),
    alpha = features ? features.alpha(sample.a) : sample.a,
    keep = fit.bits.w
      .div(2)
      .floor()
      .mod(2)
      .oneMinus()
      .mul(features ? features.keep.select(float(1), float(0)) : float(1));
  return {
    look: "cloth",
    pixel: printed.rgb.mul(aboard.oneMinus()),
    glow: lit,
    normal: faced,
    rough: features?.rough,
    hole: wearCloth.select(float(1), alpha).mul(keep, beast ? float(1) : torn.select(float(0), float(1))),
    shape,
  };
};
export const personSurface = (name: string, person: Person) => {
  const { glow } = person;
  const surface = new Surface(name, () => personParts(person), THREE.DoubleSide);
  surface.alphaTest = 0.45;
  if (glow)
    Object.assign(surface, { transparent: true, opacity: 0.8, depthTest: false, depthWrite: false, fog: false });
  return surface;
};
