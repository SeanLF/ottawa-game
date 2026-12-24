import * as THREE from "three";
import { flare, material } from "./look";
import type { Shape } from "./stock";

export interface Group { shape: string; reach: number; near: number; places: Float32Array; tones: Float32Array; count: number; city: 0 | 1 | 2 }
interface Bed { mesh: THREE.InstancedMesh; tone: THREE.InstancedBufferAttribute; room: number }
export const FLARE = "flare";
const START = 32;
export const stage = (scene: THREE.Scene, shapes: Map<string, Shape>) => {
  const beds = new Map<string, Bed>(), quad = new THREE.PlaneGeometry(1, 1);
  const bed = (shape: string, near: boolean, need: number): Bed | null => {
    const key = `${shape}-${near ? "near" : "far"}`, had = beds.get(key), from = shape === FLARE ? quad : shapes.get(shape)?.[near ? "near" : "far"];
    if (!from || (had && had.room >= need)) return had ?? null;
    if (had) { scene.remove(had.mesh); had.mesh.geometry.dispose(); had.mesh.dispose(); }
    const room = Math.max(START, Math.ceil(need * 1.5)), g = new THREE.BufferGeometry(), tone = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4), mesh = new THREE.InstancedMesh(g, shape === FLARE ? flare : material, room);
    for (const [name, a] of Object.entries(from.attributes)) g.setAttribute(name, a);
    g.setIndex(from.index);
    g.setAttribute("tone", tone);
    Object.assign(mesh, { frustumCulled: false, castShadow: near && shape !== FLARE, receiveShadow: shape !== FLARE, renderOrder: shape === FLARE ? 13 : 0, name: key });
    scene.add(mesh);
    const made = { mesh, tone, room };
    beds.set(key, made);
    return made;
  };
  const show = (groups: Iterable<Group>, x: number, y: number, lift: number, stands: (city: Group["city"], x: number, y: number) => boolean): number => {
    const picks = new Map<string, { shape: string; near: boolean; list: [Group, number][] }>();
    let shown = 0;
    for (const g of groups) {
      for (let k = 0; k < g.count; k += 1) {
        const px = g.places[k * 16 + 12], py = -g.places[k * 16 + 14], far = Math.hypot(px - x, py - y, lift);
        if (far > g.reach || !stands(g.city, px, py)) continue;
        const near = far < g.near, key = `${g.shape}-${near ? "near" : "far"}`, pick = picks.get(key) ?? { shape: g.shape, near, list: [] };
        if (!pick.list.length) picks.set(key, pick);
        pick.list.push([g, k]);
        shown += 1;
      }
    }
    for (const [key, b] of beds) if (!picks.has(key)) { b.mesh.count = 0; b.mesh.visible = false; }
    for (const { shape, near, list } of picks.values()) {
      const b = bed(shape, near, list.length);
      if (!b) continue;
      const at = b.mesh.instanceMatrix.array, tone = b.tone.array;
      list.forEach(([g, k], n) => { at.set(g.places.subarray(k * 16, k * 16 + 16), n * 16); tone.set(g.tones.subarray(k * 4, k * 4 + 4), n * 4); });
      b.mesh.count = list.length;
      b.mesh.visible = true;
      for (const a of [b.mesh.instanceMatrix, b.tone]) { a.clearUpdateRanges(); a.addUpdateRange(0, list.length * a.itemSize); a.needsUpdate = true; }
    }
    return shown;
  };
  return { show, beds };
};
