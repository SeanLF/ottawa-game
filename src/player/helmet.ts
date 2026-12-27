import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { flat } from "../traffic/wheels";
import type { Figure } from "./figure";

type Style = "town" | "bowl" | "vent";
type Three = [number, number, number];
/** A helmet file as a mesh around a head of size one; where the last number of its colour is a half, it takes the colour of its owner. */
export const shellOf = async (style: Style): Promise<THREE.BufferGeometry> => {
  const g = flat(
    (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/models/rides/helmet-${style}-near.glb?4`))
      .scene,
    [],
  );
  g.deleteAttribute("gear");
  return g;
};
/** The round of the head of each person in the crowd: its middle, seen from the joint of the head, and its half width, height and depth. */
export const skulls = async (): Promise<Record<string, { skull: { at: Three; size: Three } }>> => {
  const r = await fetch("/models/folk/seats.json");
  if (!r.ok) throw new Error(`seats.json ${r.status}`);
  return ((await r.json()) as { people: Record<string, { skull: { at: Three; size: Three } }> }).people;
};
/** The helmets of the cyclists, on the player's own head: one shell for each colour. Call `sit` after `play`, with the number of the colour. */
export const helmet = async (
  me: Figure,
  head: number,
  style: Style,
  shells: readonly number[],
  coats: readonly THREE.Material[],
) => {
  const bare = await shellOf(style);
  const on = new THREE.Matrix4(),
    straight = new THREE.Quaternion(),
    big = new THREE.Vector3(),
    place = new THREE.Matrix4(),
    tone = new THREE.Color();
  const all = shells.map((shell) => {
    const g = bare.clone(),
      old = g.getAttribute("color"),
      color = new Float32Array(old.count * 3);
    tone.setHex(shell);
    for (let k = 0; k < old.count; k += 1) {
      const own = Math.abs(old.getW(k) - 0.5) < 0.1;
      color.set(
        [old.getX(k) * (own ? tone.r : 1), old.getY(k) * (own ? tone.g : 1), old.getZ(k) * (own ? tone.b : 1)],
        k * 3,
      );
    }
    g.setAttribute("color", new THREE.BufferAttribute(color, 3));
    return coats.map((m) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      me.whole.add(mesh);
      return mesh;
    });
  });
  return {
    sit: (which: number): void => {
      me.joint(head, place).multiply(on.compose(me.skull, straight, big.copy(me.size)));
      all.forEach((pair, k) => {
        for (const m of pair) {
          m.visible = k === which;
          m.matrix.copy(place);
          m.matrixWorldNeedsUpdate = true;
        }
      });
    },
  };
};
