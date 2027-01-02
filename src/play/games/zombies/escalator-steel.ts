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
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
const EDGE = [0.19, 1.73, 2.4] as const;
const swung = (p: V3, turn: F, roll: F): V3 => {
  const c = turn.cos(),
    s = turn.sin(),
    d = roll.cos(),
    e = roll.sin(),
    y = p.y.mul(c).add(p.z.mul(s)),
    z = p.z.mul(c).sub(p.y.mul(s));
  return vec3(p.x.mul(d).sub(y.mul(e)), p.x.mul(e).add(y.mul(d)), z);
};
export const steelwork = (back: { value: number }, swing: { value: THREE.Vector4 }, own: boolean): Surface =>
  new Surface(
    "gun",
    () => {
      const uv = attribute<"vec2">("uv", "vec2"),
        steel = varying(uv.x),
        shine = steel.min(1),
        slid = reference("value", "float", back),
        way = reference("value", "vec4", swing),
        pins = step(1.5, uv.y).mul(step(uv.y, 2.5)),
        rolls = step(2.5, uv.y),
        slides = step(0.5, uv.y).mul(step(uv.y, 1.5)),
        turn = way.x.mul(pins),
        roll = way.y.mul(rolls);
      return {
        look: "piece",
        pixel: vertexColor().rgb,
        ...(own
          ? {
              rough: mix(0.55, 0.34, shine),
              metal: shine.mul(0.7),
              glow: vec3(...EDGE).mul(step(1.5, steel)),
            }
          : { rough: float(0.42), metal: float(0.35) }),
        shape: () => {
          const hub = vec3(0, way.w.mul(pins.add(rolls)), way.z.mul(pins));
          return {
            at: swung(positionGeometry.sub(hub), turn, roll)
              .add(hub)
              .sub(vec3(0, 0, slides.mul(slid))),
            up: swung(normalGeometry, turn, roll),
          };
        },
      };
    },
    THREE.DoubleSide,
  );
