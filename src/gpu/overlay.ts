import * as THREE from "three/webgpu";
import {
  mrt,
  perspectiveDepthToViewZ,
  positionGeometry,
  uniform,
  uv,
  vec2,
  vec4,
  viewZToReversedPerspectiveDepth,
} from "three/tsl";
import { OVER } from "./covering.ts";
import type { RoomPass } from "./pipe.ts";

type V4 = THREE.Node<"vec4">;
const LAST = 1e6;
export const overlay = (room: RoomPass, exposure: THREE.Node<"float">) => {
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: true }),
    inner = uniform(new THREE.Vector2(0.1, 1000)),
    outer = uniform(new THREE.Vector2(0.1, 1000)),
    at = vec2(uv().x, uv().y.oneMinus()),
    of = (name: string) => room.getTextureNode(name).sample(at) as unknown as V4,
    seen = of("output"),
    far = perspectiveDepthToViewZ(of("depth").r, inner.x, inner.y);
  material.name = OVER;
  material.vertexNode = vec4(positionGeometry.xy, 0.5, 1);
  material.colorNode = seen.rgb.div(seen.a.max(0.0001)).div(exposure.max(0.0001));
  material.opacityNode = seen.a;
  material.maskNode = seen.a.greaterThan(0.02) as never;
  material.depthNode = viewZToReversedPerspectiveDepth(far, outer.x, outer.y).clamp(0, 1) as never;
  material.mrtNode = mrt({ velocity: vec4(of("velocity").xyz, 1) });
  material.fog = false;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = LAST;
  return {
    mesh,
    follow: (own: THREE.PerspectiveCamera, city: THREE.PerspectiveCamera): void => {
      inner.value.set(own.near, own.far);
      outer.value.set(city.near, city.far);
    },
    dispose: (): void => {
      material.dispose();
      mesh.geometry.dispose();
    },
  };
};
export const alone = (scene: THREE.Object3D, show: () => void): void => {
  const hidden = scene.children.filter((o) => o.visible && !(o instanceof THREE.Light));
  for (const o of hidden) o.visible = false;
  try {
    show();
  } finally {
    for (const o of hidden) o.visible = true;
  }
};
