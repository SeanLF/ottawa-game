import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  float,
  fog,
  mix,
  positionView,
  positionWorld,
  rangeFogFactor,
  smoothstep,
  texture,
  uniform,
  vec2,
} from "three/tsl";
import { now } from "../draw/blocks/now.ts";

const DEEP = 3,
  LAYER = 70,
  THIN = 0.3,
  PATCH = 230,
  UNEVEN = 0.35;
export const mist = (scene: THREE.Scene, own: THREE.Fog, noise: THREE.Texture, much: Node<"float">): void => {
  const reach = uniform(new THREE.Vector2()).onRenderUpdate((_, self) => {
      self.value.set(own.near, own.far);
    }),
    far = positionView.length(),
    drift = vec2(now.time.mul(1.1), now.time.mul(0.5)),
    patch = texture(noise, positionWorld.xz.add(drift).div(PATCH)).level(float(2)).g.sub(0.5).mul(UNEVEN).add(1),
    low = mix(THIN, 1, positionWorld.y.sub(LAYER).max(0).div(LAYER).negate().exp()),
    soft = far.mul(DEEP).div(reach.y).mul(patch).mul(low).negate().exp().oneMinus(),
    clear = rangeFogFactor(reach.x, reach.y),
    whole = mix(clear, soft, smoothstep(0.1, 0.45, much));
  (scene as unknown as { fogNode: unknown }).fogNode = fog(uniform(own.color), whole);
};
