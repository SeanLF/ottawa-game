import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { tinted } from "../rides/parts.ts";
import { type Load, numbers } from "./rule.ts";

const END = "#c9a47a",
  CORE = "#b99165",
  SIDES = 9,
  white = new THREE.Color(0xffffff);
const hex = (tone: string): number => new THREE.Color(tone).getHex();
/** A log of the model with its cut ends: it lies along z, from -1 to 1 and one wide to each side. */
const log = (bark: string): THREE.BufferGeometry =>
  mergeGeometries([
    tinted(new THREE.CylinderGeometry(1, 1, 2, SIDES, 1, true).rotateX(Math.PI / 2), hex(bark)),
    ...[-1, 1].flatMap((s) =>
      [
        [1, END, 0],
        [0.5, CORE, 0.002],
      ].map(([r, tone, out]) =>
        tinted(
          new THREE.CircleGeometry(r as number, SIDES)
            .rotateY(s < 0 ? Math.PI : 0)
            .translate(0, 0, s * (1 + (out as number))),
          hex(tone as string),
        ),
      ),
    ),
  ]);
/** Everything of one kind that lies about or is on its way, in one draw. */
export const pile = (scene: THREE.Scene, row: Load) => {
  const first = new THREE.Color(row.tones[0]),
    tones = row.tones.map((t) => {
      const c = new THREE.Color(t);
      return new THREE.Color(c.r / first.r, c.g / first.g, c.b / first.b);
    });
  const all = new THREE.InstancedMesh(
    log(row.tones[0]),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    numbers.most,
  );
  all.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  all.setColorAt(0, white);
  all.count = 0;
  all.frustumCulled = false;
  all.castShadow = all.receiveShadow = true;
  scene.add(all);
  return {
    all,
    /** Draws them; without `fresh` only their places are new. */
    draws: (list: readonly { place: THREE.Matrix4; tone: number }[], fresh: boolean): void => {
      all.count = list.length;
      all.visible = list.length > 0;
      list.forEach(({ place, tone }, k) => {
        all.setMatrixAt(k, place);
        if (fresh) all.setColorAt(k, tones[tone % tones.length]);
      });
      all.instanceMatrix.needsUpdate = true;
      if (fresh && all.instanceColor) all.instanceColor.needsUpdate = true;
    },
  };
};
export type Pile = ReturnType<typeof pile>;
