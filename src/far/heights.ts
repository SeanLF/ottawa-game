import { attribute, texture, uniform, vec2, vec4 } from "three/tsl";
import * as THREE from "three/webgpu";
import { into } from "../draw/blocks/offscreen.ts";

export const paster = () => {
  const from = texture(new THREE.Texture()),
    place = uniform(new THREE.Vector4()),
    part = uniform(new THREE.Vector4(0, 0, 1, 1)),
    at = attribute<"vec2">("corner", "vec2"),
    m = new THREE.NodeMaterial(),
    sheet = new THREE.BufferGeometry()
      .setAttribute("corner", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
      .setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(12), 3))
      .setIndex([0, 1, 2, 0, 2, 3]),
    mesh = new THREE.Mesh(sheet, m),
    scene = new THREE.Scene().add(mesh),
    eye = new THREE.OrthographicCamera();
  Object.assign(m, { depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NoBlending });
  m.vertexNode = vec4(place.xy.add(place.zw.mul(at)), 0, 1);
  m.fragmentNode = vec4(from.sample(vec2(part.xy.add(part.zw.mul(at.toVarying())))).r.sub(80), 0, 0, 1);
  mesh.frustumCulled = false;
  return (target: THREE.RenderTarget, map: THREE.Texture, to: readonly number[], cut: readonly number[]): void => {
    from.value = map;
    place.value.fromArray(to);
    part.value.fromArray(cut);
    into(target, scene, eye, false);
  };
};
