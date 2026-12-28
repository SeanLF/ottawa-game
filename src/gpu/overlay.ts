import * as THREE from "three/webgpu";
import { mrt, positionGeometry, uniform, uv, vec2, vec3, vec4 } from "three/tsl";
import type { RoomPass } from "./pipe.ts";

type V4 = THREE.Node<"vec4">;
const AWAY = 4,
  LAST = 1e6;
export const overlay = (room: RoomPass, exposure: THREE.Node<"float">) => {
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: true }),
    depth = uniform(0.5),
    before = uniform(new THREE.Matrix4()),
    [now, was, back] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()],
    point = new THREE.Vector3(),
    at = uv(),
    seen = room.getTextureNode().sample(vec2(at.x, at.y.oneMinus())) as unknown as V4,
    here = at.mul(2).sub(1),
    then = before.mul(vec4(here, depth, 1)) as unknown as V4;
  material.name = "room over the street";
  material.vertexNode = vec4(positionGeometry.xy, depth, 1);
  material.colorNode = seen.rgb.div(seen.a.max(0.0001)).div(exposure.max(0.0001));
  material.opacityNode = seen.a;
  material.maskNode = seen.a.greaterThan(0.02) as never;
  material.mrtNode = mrt({ velocity: vec4(vec3(here.sub(then.xy.div(then.w)), 0), 1) });
  material.fog = false;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = LAST;
  let known = false;
  return {
    mesh,
    follow: (camera: THREE.PerspectiveCamera): void => {
      camera.updateMatrixWorld();
      now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      depth.value = Math.max(0.001, Math.min(0.999, point.set(0, 0, -AWAY).applyMatrix4(camera.projectionMatrix).z));
      before.value.multiplyMatrices(known ? was : now, back.copy(now).invert());
      was.copy(now);
      known = true;
    },
    forget: (): void => {
      known = false;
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
