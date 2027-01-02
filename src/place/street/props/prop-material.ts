import * as THREE from "three";
import {
  attribute,
  batchColor,
  float,
  int,
  mix,
  mx_noise_float,
  normalGeometry,
  positionGeometry,
  smoothstep,
  step,
  uniform,
  uniformArray,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { TODAY } from "../../../base/city-styles/city.ts";
import { family, identified } from "../../../base/contracts/material-looks.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { paints } from "./event-paint.ts";
import type { World } from "./prop-rows.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const clothP = (k: F): V3 =>
  k
    .lessThan(0.17)
    .select(
      vec3(0.62, 0.36, 0.07),
      k
        .lessThan(0.34)
        .select(
          vec3(0.5, 0.15, 0.08),
          k
            .lessThan(0.5)
            .select(
              vec3(0.07, 0.24, 0.16),
              k
                .lessThan(0.67)
                .select(vec3(0.7, 0.62, 0.46), k.lessThan(0.84).select(vec3(0.06, 0.24, 0.27), vec3(0.3, 0.11, 0.19))),
            ),
        ),
    ) as unknown as V3;
const colours = uniformArray(
  paints.flatMap((row) => row.map((rgb) => new THREE.Vector3(...rgb))),
  "vec3",
);
export const skin = (world: World) =>
  new Surface(
    identified(family("placed", world)),
    () => {
      const ink = attribute<"vec4">("color", "vec4") as V4,
        p = positionGeometry,
        look = ink.a.mul(10).add(0.5).floor(),
        n = mx_noise_float(p.mul(2.4)).mul(0.5).add(0.5),
        mask = attribute<"vec2">("eventTint", "vec2"),
        slot = mask.x.sub(1).max(0),
        palette = batchColor.a.sub(1).max(0),
        pigment = colours.element(int(palette.mul(paints[0].length).add(slot))) as unknown as V3,
        base = mask.x.greaterThan(0.5).select(pigment.mul(mask.y), ink.rgb) as unknown as V3,
        seed = base.x.mul(1.7).add(base.z.mul(2.3)).fract(),
        stripe = step(0.5, p.x.div(0.62).add(0.25).fract()).mul(uniform(world === TODAY ? 0 : 0.95)),
        pale = smoothstep(0.3, 0.55, base.dot(vec3(1 / 3, 1 / 3, 1 / 3))),
        cloth = mix(base, base.mul(clothP(seed)).mul(1.5), pale.mul(stripe)),
        wood = base.mul(n.mul(0.3).add(0.84)),
        water = mix(vec3(0.05, 0.085, 0.08), vec3(0.12, 0.17, 0.16), n),
        syrup = mix(vec3(0.16, 0.22, 0.22), vec3(0.82, 0.9, 0.92), n),
        pixel = look
          .lessThan(0.5)
          .select(
            base,
            look
              .lessThan(1.5)
              .select(
                base.mul(n.mul(0.28).add(0.86)),
                look
                  .lessThan(2.5)
                  .select(
                    base,
                    look
                      .lessThan(3.5)
                      .select(
                        wood,
                        look
                          .lessThan(4.5)
                          .select(
                            cloth,
                            look
                              .lessThan(5.5)
                              .select(base, look.lessThan(6.5).select(water, look.lessThan(7.5).select(syrup, base))),
                          ),
                      ),
                  ),
              ),
          ),
        glow = base
          .mul(vec3(1, 0.78, 0.48))
          .mul(now.night.mul(2.4))
          .mul(step(4.5, look).mul(step(look, 5.5))),
        rough = look
          .lessThan(0.5)
          .select(
            float(0.6),
            look
              .lessThan(2.5)
              .select(
                float(0.46),
                look
                  .lessThan(4.5)
                  .select(
                    float(0.9),
                    look.lessThan(6.5).select(float(0.1), look.lessThan(8.5).select(float(0.3), float(0.12))),
                  ),
              ),
          );
      return {
        look: "placed",
        pixel: pixel as unknown as V3,
        rough: rough as unknown as F,
        glow: glow as unknown as V3,
        shape: () => ({ at: p, up: normalGeometry }),
      };
    },
    THREE.DoubleSide,
  );
