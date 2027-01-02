import { texture, uniform, vec2, vec4 } from "three/tsl";
import * as THREE from "three/webgpu";
import { brush } from "../../../base/drawing/shader-nodes/texture-painter.ts";

export const paster = () => {
  const from = texture(new THREE.Texture()),
    part = uniform(new THREE.Vector4(0, 0, 1, 1)),
    lay = brush((at) => vec4(from.sample(vec2(part.xy.add(part.zw.mul(at)))).r.sub(80), 0, 0, 1));
  return (target: THREE.RenderTarget, map: THREE.Texture, to: readonly number[], cut: readonly number[]): void => {
    from.value = map;
    part.value.fromArray(cut);
    lay(target, to);
  };
};
