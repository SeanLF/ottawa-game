import * as THREE from "three";
import { dark, dress, type figure } from "../player/figure";
import { HIGH } from "./boot";

export type Feet = Record<"l" | "r", { bone: number; at: [number, number, number] }>;
/** Skating boots on his feet. Call `step` after `play`; the figure has to stand `HIGH` above the ground. */
export const shoes = (me: Awaited<ReturnType<typeof figure>>, feet: Feet, shape: THREE.BufferGeometry, floor: { value: number }) => {
  const more = { uFloor: floor }, lit = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), false, more, false), cast = dress(dark(), true, more, false);
  const pair = (["l", "r"] as const).map((side) => {
    const { bone, at } = feet[side], stand = new THREE.Matrix4().makeTranslation(at[0], 0, at[2]), meshes = [new THREE.Mesh(shape, lit), new THREE.Mesh(shape, cast)];
    for (const m of meshes) { m.matrixAutoUpdate = false; m.receiveShadow = true; m.frustumCulled = false; me.whole.add(m); }
    return { bone, stand, meshes, m: new THREE.Matrix4(), spot: new THREE.Vector3() };
  });
  return {
    pair,
    show: (on: boolean): void => { for (const { meshes } of pair) for (const m of meshes) m.visible = on; },
    step: (): void => {
      for (const shoe of pair) {
        me.joint(shoe.bone, shoe.m).multiply(shoe.stand);
        for (const mesh of shoe.meshes) { mesh.matrix.copy(shoe.m); mesh.matrixWorldNeedsUpdate = true; }
        shoe.spot.set(0, -HIGH, 0.06).applyMatrix4(shoe.m).applyMatrix4(me.whole.matrixWorld);
      }
    },
  };
};
export type Shoes = ReturnType<typeof shoes>;
