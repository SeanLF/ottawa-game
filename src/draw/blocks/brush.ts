import { attribute, uniform, varying, vec2, vec4 } from "three/tsl";
import type { Node } from "three/webgpu";
import * as THREE from "three/webgpu";
import { into } from "./offscreen.ts";

type V2 = Node<"vec2">;
const eye = new THREE.OrthographicCamera();
export const brush = (paint: (at: V2) => Node<"vec4">) => {
  const corner = attribute<"vec2">("corner", "vec2"),
    part = uniform(new THREE.Vector4(0, 0, 1, 1)),
    spot = part.xy.add(part.zw.mul(corner)),
    m = new THREE.NodeMaterial(),
    mesh = new THREE.Mesh(
      new THREE.BufferGeometry()
        .setAttribute("corner", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
        .setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(12), 3))
        .setIndex([0, 1, 2, 0, 2, 3]),
      m,
    ),
    scene = new THREE.Scene().add(mesh);
  Object.assign(m, { depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NoBlending });
  m.vertexNode = vec4(vec2(spot.x.mul(2).sub(1), spot.y.mul(-2).add(1)), 0, 1);
  m.fragmentNode = paint(varying(corner) as unknown as V2);
  mesh.frustumCulled = false;
  return (target: THREE.RenderTarget, where: readonly number[] = [0, 0, 1, 1]): void => {
    part.value.fromArray(where);
    into(target, scene, eye, false);
  };
};
