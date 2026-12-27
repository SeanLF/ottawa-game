import * as THREE from "three";
import { dark, dress, type figure } from "../player/figure";
import { past } from "../core/past";
import { boot, HIGH } from "./boot";

export type Feet = Record<"l" | "r", { bone: number; at: [number, number, number] }>;
/** How far his feet point outwards as he stands. */
const SPLAY = 0.175;
/** Skating boots on his feet, in place of his shoes. Call `step` after `play`; the figure has to stand `HIGH` above the ground. */
export const shoes = (
  me: Awaited<ReturnType<typeof figure>>,
  feet: Feet,
  paved: boolean,
  floor: { value: number },
  guards = false,
) => {
  let old = past(),
    shape = boot(paved, old ? "old" : "own", guards);
  const more = { uFloor: floor },
    lit = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), false, more, false),
    cast = dress(dark(), true, more, false);
  const pair = (["l", "r"] as const).map((side) => {
    const { bone, at } = feet[side],
      stand = new THREE.Matrix4().makeRotationY(side === "l" ? SPLAY : -SPLAY).setPosition(at[0], 0, at[2]),
      meshes = [new THREE.Mesh(shape, lit), new THREE.Mesh(shape, cast)];
    for (const m of meshes) {
      m.matrixAutoUpdate = false;
      m.receiveShadow = true;
      m.frustumCulled = false;
      me.whole.add(m);
    }
    return { bone, stand, meshes, m: new THREE.Matrix4(), spot: new THREE.Vector3() };
  });
  const worn = me.feel.uShod;
  worn.value = 1;
  return {
    pair,
    show: (on: boolean): void => {
      worn.value = Number(on);
      for (const { meshes } of pair) for (const m of meshes) m.visible = on;
    },
    step: (): void => {
      if (old !== past()) {
        old = past();
        shape.dispose();
        shape = boot(paved, old ? "old" : "own", guards);
        for (const { meshes } of pair) for (const m of meshes) m.geometry = shape;
      }
      for (const shoe of pair) {
        me.joint(shoe.bone, shoe.m).multiply(shoe.stand);
        for (const mesh of shoe.meshes) {
          mesh.matrix.copy(shoe.m);
          mesh.matrixWorldNeedsUpdate = true;
        }
        shoe.spot.set(0, -HIGH, 0.06).applyMatrix4(shoe.m).applyMatrix4(me.whole.matrixWorld);
      }
    },
  };
};
export type Shoes = ReturnType<typeof shoes>;
