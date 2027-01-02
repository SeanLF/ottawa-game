import * as THREE from "three";
import { attribute, dot, float, mod, normalGeometry, reference, screenCoordinate, step, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import { uni } from "../../base/core/runtime-globals.ts";
import { type Placed, Surface } from "../../base/drawing/shader-nodes/surface-material.ts";
import { brollySheen } from "../../base/drawing/shader-nodes/weather-shader.ts";

type V3 = Node<"vec3">;
const CLEAR = 0.4,
  THROUGH = 0.11;

export const brolly = (tone: () => V3, shape: () => Placed): Surface =>
  new Surface(
    "brolly",
    () => {
      const ink = attribute<"vec4">("color", "vec4"),
        own = attribute<"vec4">("own", "vec4"),
        cloth = step(ink.a.sub(0.502).abs(), 0.03),
        under = cloth.mul(step(normalGeometry.y, 0)),
        night = reference("value", "float", uni.uNight),
        pale = step(CLEAR, dot(own.rgb, vec3(0.3, 0.6, 0.1))),
        weave = mod(screenCoordinate.x.floor().add(screenCoordinate.y.floor()), 2);
      return {
        look: "brolly",
        tone: tone(),
        shape,
        shine: brollySheen(cloth.sub(under), uni.uWet),
        glow: tone().mul(under).mul(night.oneMinus()).mul(THROUGH),
        hole: float(1).sub(pale.mul(cloth).mul(weave)),
      };
    },
    THREE.DoubleSide,
  );
