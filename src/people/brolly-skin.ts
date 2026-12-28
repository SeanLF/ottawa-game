import * as THREE from "three";
import type { Node } from "three/webgpu";
import { attribute, dot, float, mod, normalGeometry, reference, screenCoordinate, step, vec3 } from "three/tsl";
import { uni } from "../core/core";
import { type Placed, Surface } from "../draw/blocks/surface.ts";

type V3 = Node<"vec3">;
const CLEAR = 0.4,
  THROUGH = 0.11,
  SHEEN = 0.55;

export const brolly = (tone: () => V3, shape: () => Placed): Surface =>
  new Surface(
    "brolly",
    () => {
      const ink = attribute<"vec4">("color", "vec4"),
        own = attribute<"vec4">("own", "vec4"),
        cloth = step(ink.a.sub(0.502).abs(), 0.03),
        under = cloth.mul(step(normalGeometry.y, 0)),
        wet = reference("value", "float", uni.uWet) as unknown as Node<"float">,
        night = reference("value", "float", uni.uNight) as unknown as Node<"float">,
        pale = step(CLEAR, dot(own.rgb, vec3(0.3, 0.6, 0.1))),
        weave = mod(screenCoordinate.x.floor().add(screenCoordinate.y.floor()), 2);
      return {
        look: "brolly",
        tone: tone(),
        shape,
        shine: cloth.sub(under).mul(wet).mul(SHEEN) as unknown as Node<"float">,
        glow: tone().mul(under).mul(night.oneMinus()).mul(THROUGH) as unknown as V3,
        hole: float(1).sub(pale.mul(cloth).mul(weave)) as unknown as Node<"float">,
      };
    },
    THREE.DoubleSide,
  );
