import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { swung } from "./carver.ts";

const WOOD = [0.36, 0.2, 0.09],
  STEEL = [0.42, 0.44, 0.46],
  CHISEL = { butt: 0.09, long: 0.24, down: -0.1 },
  SWING = { up: 0.34, back: 0.16 };
const painted = (g: THREE.BufferGeometry, [r, green, b]: number[], y: number): THREE.BufferGeometry => {
  const n = g.translate(0, y, 0).attributes.position.count;
  return g.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [r, green, b]).flat(), 3),
  );
};
/** A chisel for the left hand and a wooden mallet for the right one; y runs along the handles. */
export const tools = (scene: THREE.Object3D) => {
  const stuff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    make = (parts: THREE.BufferGeometry[]) =>
      Object.assign(new THREE.Mesh(mergeGeometries(parts), stuff), {
        castShadow: true,
        visible: false,
        name: "carver's tool",
      });
  const chisel = make([
      painted(new THREE.CylinderGeometry(0.017, 0.014, 0.17, 10), WOOD, 0),
      painted(new THREE.BoxGeometry(0.034, 0.17, 0.007), STEEL, 0.16),
    ]),
    mallet = make([
      painted(new THREE.CylinderGeometry(0.014, 0.016, 0.3, 8), WOOD, 0.1),
      painted(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 14).rotateX(Math.PI / 2), WOOD, 0.27),
    ]),
    up = new THREE.Vector3(0, 1, 0),
    ahead = new THREE.Vector3(),
    butt = new THREE.Vector3(),
    way = new THREE.Vector3();
  scene.add(chisel, mallet);
  return {
    none: (): void => {
      chisel.visible = mallet.visible = false;
    },
    /** Both palms in the world, which way he looks, and where in his round he is. */
    put: (left: THREE.Vector3, right: THREE.Vector3, turn: number, share: number): void => {
      const b = swung(share);
      ahead.set(Math.cos(turn), CHISEL.down, -Math.sin(turn)).normalize();
      butt.copy(left).addScaledVector(ahead, -CHISEL.butt);
      chisel.position.copy(left);
      chisel.quaternion.setFromUnitVectors(up, ahead);
      mallet.position.copy(right);
      mallet.quaternion.setFromUnitVectors(
        up,
        way
          .copy(butt)
          .addScaledVector(ahead, -SWING.back * b)
          .addScaledVector(up, SWING.up * b)
          .sub(right)
          .normalize(),
      );
      chisel.visible = mallet.visible = true;
    },
  };
};
