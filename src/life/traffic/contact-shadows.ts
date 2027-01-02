import { smoothstep, uv } from "three/tsl";
import * as THREE from "three/webgpu";
import { patchOf } from "../../base/drawing/shader-nodes/ground-decal.ts";
import rules from "./contact-shadows.json" with { type: "json" };

type Foot = { front: number; rear: number; wide: number };
const contactMask = () => {
  const at = uv().sub(0.5).mul(2).abs(),
    edge = smoothstep(rules.softFrom, 1, at.x.max(at.y)).oneMinus(),
    wheels = smoothstep(0, rules.wheelSoft, at.x.sub(rules.wheelSide).abs()).oneMinus();
  return edge.mul(wheels.mul(1 - rules.centre).add(rules.centre));
};

export const contacts = (scene: THREE.Scene, most: number) => {
  const { material, renderOrder, frustumCulled } = patchOf("vehicle-contact", { mask: contactMask() }),
    plane = new THREE.PlaneGeometry().rotateX(-Math.PI / 2),
    mesh = new THREE.InstancedMesh(plane, material, most),
    matrix = new THREE.Matrix4(),
    scale = new THREE.Vector3(),
    at = new THREE.Vector3();
  Object.assign(mesh, { renderOrder, frustumCulled, count: 0, visible: false });
  scene.add(mesh);
  return {
    begin: (): void => {
      mesh.count = 0;
    },
    put: (place: THREE.Matrix4, { front, rear, wide }: Foot): void => {
      at.set(0, -rules.belowVehicle, (front + rear) / 2).applyMatrix4(place);
      scale.set(wide + 2 * rules.pad, 1, front - rear + 2 * rules.pad);
      mesh.setMatrixAt(mesh.count++, matrix.copy(place).scale(scale).setPosition(at));
    },
    end: (): void => {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    },
  };
};
