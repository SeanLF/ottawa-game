import * as THREE from "three";
import { goes } from "../bridge/decks";
import { past } from "../core/past";
import { raise } from "../bridge/raised";
import { railings, type Spiral, stepOn, tightAt, wound } from "./spiral";

const all: Spiral[] = [],
  steel = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
/** The step of a winding stair under feet at this height, or null. Those of today were not there in the 1890s. */
export const spiralAt = (x: number, y: number, z: number): number | null => {
  if (all.length && !past())
    for (const s of all) {
      const on = Math.abs(x - s.x) > s.outer + 1 || Math.abs(y - s.y) > s.outer + 1 ? null : stepOn(s, x, y, z);
      if (on !== null) return on;
    }
  return null;
};
export const tight = (x: number, y: number): boolean => !past() && all.some((s) => tightAt(s, x, y));
export const spirals = (scene: THREE.Object3D, list: readonly Spiral[]): void => {
  for (const s of list) {
    const { at, tint } = wound(s),
      g = new THREE.BufferGeometry(),
      group = new THREE.Group();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, steel);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    scene.add(group);
    goes([], group, [s.x, s.y]);
    raise([], railings(s), { later: true, stands: () => !past(s.x, s.y) });
    all.push(s);
  }
};
