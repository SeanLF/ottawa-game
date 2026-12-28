import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  attribute,
  float,
  mix,
  normalGeometry,
  positionGeometry,
  reference,
  step,
  varying,
  vec3,
  vertexColor,
} from "three/tsl";
import { Surface } from "../../draw/blocks/surface.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const EDGE = [0.19, 1.73, 2.4] as const;
const swung = (p: V3, turn: F, roll: F): V3 => {
  const c = turn.cos(),
    s = turn.sin(),
    d = roll.cos(),
    e = roll.sin(),
    y = p.y.mul(c).add(p.z.mul(s)),
    z = p.z.mul(c).sub(p.y.mul(s));
  return vec3(p.x.mul(d).sub(y.mul(e)), p.x.mul(e).add(y.mul(d)), z) as unknown as V3;
};
export const steelwork = (back: { value: number }, swing: { value: THREE.Vector4 }, own: boolean): Surface =>
  new Surface(
    "gun",
    () => {
      const uv = attribute<"vec2">("uv", "vec2") as unknown as V2,
        steel = varying(uv.x) as unknown as F,
        shine = steel.min(1),
        slid = reference("value", "float", back) as unknown as F,
        way = reference("value", "vec4", swing) as unknown as V4,
        pins = step(1.5, uv.y).mul(step(uv.y, 2.5)),
        rolls = step(2.5, uv.y),
        slides = step(0.5, uv.y).mul(step(uv.y, 1.5)),
        turn = way.x.mul(pins) as unknown as F,
        roll = way.y.mul(rolls) as unknown as F;
      return {
        look: "piece",
        pixel: vertexColor().rgb as unknown as V3,
        ...(own
          ? {
              rough: mix(0.55, 0.34, shine) as unknown as F,
              metal: shine.mul(0.7) as unknown as F,
              glow: vec3(...EDGE).mul(step(1.5, steel)) as unknown as V3,
            }
          : { rough: float(0.42), metal: float(0.35) }),
        shape: () => {
          const hub = vec3(0, way.w.mul(pins.add(rolls)), way.z.mul(pins)) as unknown as V3;
          return {
            at: swung(positionGeometry.sub(hub) as unknown as V3, turn, roll)
              .add(hub)
              .sub(vec3(0, 0, slides.mul(slid))) as unknown as V3,
            up: swung(normalGeometry as unknown as V3, turn, roll),
          };
        },
      };
    },
    THREE.DoubleSide,
  );
