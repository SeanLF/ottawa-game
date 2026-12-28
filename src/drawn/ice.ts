import * as THREE from "three";
import type { Node } from "three/webgpu";
import {
  attribute,
  exp,
  float,
  mix,
  mx_noise_float,
  normalView,
  positionGeometry,
  positionViewDirection,
  referenceAttribute,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { now } from "../draw/blocks/now.ts";
import { Surface } from "../draw/blocks/surface.ts";
import { dreamAt } from "../draw/blocks/dream.ts";
import type { Lantern } from "./lanterns.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;
const MOST = 128,
  SIDES = 22;
const dyeOf = (k: F): V3 =>
  k
    .lessThan(0.5)
    .select(
      vec3(0.92, 0.42, 0.44),
      k
        .lessThan(1.5)
        .select(
          vec3(0.96, 0.62, 0.24),
          k
            .lessThan(2.5)
            .select(vec3(0.48, 0.76, 0.52), k.lessThan(3.5).select(vec3(0.36, 0.6, 0.92), vec3(0.74, 0.84, 0.92))),
        ),
    ) as unknown as V3;
const iceSurface = (): Surface =>
  Object.assign(
    new Surface("icelantern", () => {
      const kind = varying(attribute<"vec2">("kind", "vec2")) as unknown as V2,
        pos = positionGeometry as unknown as V3,
        im = referenceAttribute("instanceMatrix", "mat4") as unknown as { mul: (v: V4) => V4 },
        here = im.mul(vec4(0, 0, 0, 1)) as unknown as V4,
        spot = vec2(here.x, here.z.negate()) as unknown as V2,
        hue = kind.x,
        luck = kind.y,
        noise = (p: V2): F => mx_noise_float(p).mul(0.5).add(0.5) as unknown as F,
        r1 = pos.xz.length() as unknown as F,
        candle = step(r1, float(0.0208)).mul(step(0.056, pos.y)) as unknown as F,
        flame = candle.mul(step(0.0915, pos.y)) as unknown as F,
        rim = smoothstep(0.178, 0.198, pos.y) as unknown as F,
        cloud = noise(vec2(pos.x, pos.z).mul(21).add(vec2(9, 6).mul(pos.y)).add(luck.mul(31))) as unknown as F,
        veil = smoothstep(0.35, 0.95, cloud)
          .mul(0.6)
          .add(
            smoothstep(0.8, 0.92, noise(vec2(pos.x, pos.z).mul(130).add(vec2(90, 150).mul(pos.y)))).mul(0.4),
          ) as unknown as F,
        tint = dyeOf(hue),
        base = mix(
          tint.mul(tint).mul(0.62),
          vec3(0.8, 0.87, 0.93),
          float(0.06).add(veil.mul(0.3)).add(rim.mul(0.45)),
        ) as unknown as V3,
        pixel = candle.greaterThan(0.5).select(vec3(0.86, 0.8, 0.68), base) as unknown as V3,
        facing = normalView.dot(positionViewDirection).clamp(0, 1) as unknown as F,
        inside = step(r1, float(0.0785)).mul(step(0.05, pos.y)) as unknown as F,
        low = exp(pos.y.sub(0.085).div(0.062).pow(2).negate()) as unknown as F,
        glass = mix(
          float(0.9),
          float(0.44),
          facing.mul(float(1).sub(veil.mul(0.5))).mul(float(1).sub(rim)),
        ) as unknown as F,
        alpha = candle.greaterThan(0.5).select(float(1), glass) as unknown as F,
        flick = float(0.92).add(
          now.time
            .mul(7)
            .add(luck.mul(40))
            .sin()
            .mul(now.time.mul(3.1).add(luck.mul(17)).sin().mul(0.08)),
        ) as unknown as F,
        warm = vec3(1, 0.56, 0.2) as unknown as V3,
        candleGlow = warm
          .mul(mix(vec3(1), tint, 0.65))
          .mul(
            float(0.04)
              .add(low.mul(mix(float(0.16), float(0.62), facing.mul(facing))).mul(float(1).sub(veil.mul(0.35))))
              .add(inside.mul(0.22).mul(exp(pos.y.sub(0.05).mul(-9)))),
          )
          .mul(float(1).sub(rim.mul(0.75))) as unknown as V3,
        glow = flame
          .greaterThan(0.5)
          .select(
            mix(vec3(0.25, 0.16, 0.07), vec3(2.2, 1.35, 0.55), now.night),
            now.night.mul(flick).mul(candle.greaterThan(0.5).select(warm.mul(0.7), candleGlow)),
          ) as unknown as V3,
        hidden = step(0.6, dreamAt(spot)) as unknown as F;
      return {
        look: "ice",
        pixel,
        rough: float(0.12),
        glow,
        hole: hidden.mul(alpha) as unknown as F,
      };
    }),
    {
      transparent: true,
      alphaTest: 0.01,
    },
  );
export const ice = (scene: THREE.Scene) => {
  const cup = new THREE.LatheGeometry(
      [
        [0, 0],
        [0.082, 0],
        [0.086, 0.012],
        [0.1, 0.188],
        [0.096, 0.2],
        [0.078, 0.2],
        [0.072, 0.19],
        [0.062, 0.06],
        [0.021, 0.055],
        [0.02, 0.09],
        [0.003, 0.091],
        [0.0075, 0.104],
        [0.004, 0.122],
        [0, 0.132],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      SIDES,
    ),
    kinds = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  cup.setAttribute("kind", kinds);
  const bands = cup.index!.array.length / 6 / SIDES,
    old = Array.from(cup.index!.array);
  cup.setIndex(
    Array.from(
      { length: bands * SIDES },
      (_, k) => ((k % SIDES) * bands + bands - 1 - Math.floor(k / SIDES)) * 6,
    ).flatMap((o) => old.slice(o, o + 6)),
  );
  const all = new THREE.InstancedMesh(cup, iceSurface(), MOST),
    place = new THREE.Matrix4();
  Object.assign(all, {
    name: "ice lanterns",
    frustumCulled: false,
    renderOrder: 12.5,
    castShadow: false,
    receiveShadow: true,
    count: 0,
    visible: false,
  });
  scene.add(all);
  return (list: readonly (Lantern & { z: number })[], on: boolean): void => {
    all.count = Math.min(MOST, list.length);
    all.visible = on && all.count > 0;
    for (let k = 0; k < all.count; k += 1) {
      const { x, y, z, up, hue, luck } = list[k],
        size = up ? 0.92 : 0.95 + 0.3 * luck;
      all.setMatrixAt(
        k,
        place
          .makeRotationY(luck * 40)
          .scale(new THREE.Vector3(size, size, size))
          .setPosition(x, z + up * 0.97, -y),
      );
      kinds.setXY(k, hue, luck);
    }
    all.instanceMatrix.needsUpdate = kinds.needsUpdate = true;
  };
};
