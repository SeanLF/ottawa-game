import * as THREE from "three";
import { past } from "../../../base/core/old-city-check.ts";
import { floorSurface, type Solid, solidAt } from "../../../base/core/solid-volume.ts";
import { goes } from "../bridges/bridge-decks.ts";
import { raise } from "../bridges/raised-surfaces.ts";
import { railings, type Spiral, stepOn, tightAt, wound } from "./spiral-geometry.ts";

const all: { stair: Spiral; surface: Solid }[] = [],
  steel = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
export const spiralAt = (x: number, y: number, z: number): number | null => {
  if (all.length && !past())
    for (const { stair: s, surface } of all) {
      if (Math.abs(x - s.x) > s.outer + 1 || Math.abs(y - s.y) > s.outer + 1) continue;
      const on = solidAt(surface, { x, y, feet: z })?.standing ?? null;
      if (on !== null) return on;
    }
  return null;
};
export const tight = (x: number, y: number): boolean => !past() && all.some(({ stair }) => tightAt(stair, x, y));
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
    all.push({ stair: s, surface: floorSurface((x, y, z = -Infinity) => stepOn(s, x, y, z)) });
  }
};
