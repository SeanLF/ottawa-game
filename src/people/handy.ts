import * as THREE from "three";
import { phoneIn } from "./sitting";

/** The phones in the hands of full passengers: a dark case with a lit screen, where the baked ones have theirs. In the frame of the seat, for each of the two ways to hold one. */
const SIZE = [0.074, 0.156, 0.009] as const,
  HELD = [0, 1].map((k) => {
    const { spot, fingers, palm } = phoneIn(k),
      back = palm.clone().normalize().negate(),
      tall = fingers.clone().addScaledVector(back, -fingers.dot(back)).normalize();
    return new THREE.Matrix4()
      .makeBasis(tall.clone().cross(back), tall, back)
      .setPosition(spot.clone().addScaledVector(back, -0.012));
  });
export const phones = (scene: THREE.Scene, most: number) => {
  const box = new THREE.BoxGeometry(...SIZE),
    tone = new Float32Array(box.getAttribute("position").count * 3),
    at = new THREE.Matrix4();
  // the screen looks where the palm does
  box.groups.forEach(({ start, count }, side) => {
    for (let k = start; k < start + count; k += 1)
      tone.set(side === 5 ? [0.3, 0.42, 0.55] : [0.012, 0.012, 0.014], box.getIndex()!.getX(k) * 3);
  });
  box.setAttribute("color", new THREE.BufferAttribute(tone, 3));
  const mesh = Object.assign(new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ vertexColors: true }), most), {
    frustumCulled: false,
    count: 0,
    visible: false,
  });
  scene.add(mesh);
  return {
    begin: (): void => {
      mesh.count = 0;
    },
    put: (seat: THREE.Matrix4, k: number): void => {
      if (mesh.count < most) mesh.setMatrixAt(mesh.count++, at.multiplyMatrices(seat, HELD[k]));
    },
    end: (): void => {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    },
  };
};
