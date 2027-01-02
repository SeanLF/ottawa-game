import * as THREE from "three";
import { uSeason } from "../../../base/core/shared-uniforms.ts";

export const ROW = 8;
const LEAF = 0;
export const year = uSeason;
export const range = (from: number[] | null, to: number[] | null) => ({
  FADE_IN: from ? `vec2(${from[0].toFixed(1)}, ${from[1].toFixed(1)})` : "vec2(-2.0, -1.0)",
  FADE_OUT: to ? `vec2(${to[1].toFixed(1)}, ${to[2].toFixed(1)})` : "vec2(1e6, 2e6)",
});

export const plain = (o: THREE.Mesh) => {
  const g = new THREE.BufferGeometry(),
    from = o.geometry as THREE.BufferGeometry,
    v = new THREE.Vector3();
  o.updateWorldMatrix(true, false);
  for (const name of ["position", "normal", "uv", "color"]) {
    const a = from.attributes[name];
    if (!a) continue;
    if (name !== "position") {
      g.setAttribute(name, a);
      continue;
    }
    const at = new Float32Array(a.count * 3);
    for (let k = 0; k < a.count; k += 1)
      v.fromBufferAttribute(a, k)
        .applyMatrix4(o.matrixWorld)
        .toArray(at, k * 3);
    g.setAttribute(name, new THREE.BufferAttribute(at, 3));
  }
  return g.setIndex(from.index);
};

export class Bed {
  private data: Float32Array;
  count = 0;
  buffer: THREE.InstancedInterleavedBuffer;
  geometries: THREE.InstancedBufferGeometry[] = [];
  private room: number;
  private dirty = 0;
  private leaves = 0;
  constructor(
    scene: THREE.Scene,
    room: number,
    parts: [THREE.BufferGeometry, THREE.Material, THREE.Material | null, told?: Record<string, unknown>][],
    how: "seen" | "shadow",
    receive: boolean,
  ) {
    this.room = room;
    this.data = new Float32Array(room * ROW);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, ROW, 1);
    for (const [k, [shape, material, depth, told]] of parts.entries()) {
      const g = new THREE.InstancedBufferGeometry(),
        m = new THREE.Mesh(g, material);
      m.name = "plant";
      Object.assign(m.userData, told);
      m.matrixAutoUpdate = false;
      g.index = shape.index;
      Object.assign(g.attributes, shape.attributes);
      g.setAttribute("tree", new THREE.InterleavedBufferAttribute(this.buffer, 4, 0));
      g.setAttribute("kind", new THREE.InterleavedBufferAttribute(this.buffer, 4, 4));
      g.instanceCount = 0;
      m.frustumCulled = false;
      m.receiveShadow = receive;
      m.renderOrder = 1;
      if (how === "shadow") {
        m.castShadow = true;
        m.customDepthMaterial = depth!;
        m.onBeforeShadow = () => {
          g.instanceCount = k === LEAF ? this.leaves : this.count;
        };
        m.onAfterShadow = () => {
          g.instanceCount = 0;
        };
      } else this.geometries.push(g);
      scene.add(m);
    }
  }
  add(rows: Float32Array, k: number, wide: number, lift = 0) {
    this.put(rows, k * ROW, Math.fround(wide), Math.fround(Math.floor(rows[k * ROW + 6]) + lift / 4));
  }
  copy(rows: Float32Array, k: number) {
    const s = k * ROW;
    this.put(rows, s, rows[s + 4], rows[s + 6]);
  }
  private put(rows: Float32Array, s: number, wide: number, trim: number) {
    if (this.count >= this.room) return;
    const o = this.count * ROW,
      d = this.data;
    this.count += 1;
    if (
      Object.is(d[o], rows[s]) &&
      Object.is(d[o + 1], rows[s + 1]) &&
      Object.is(d[o + 2], rows[s + 2]) &&
      Object.is(d[o + 3], rows[s + 3]) &&
      Object.is(d[o + 4], wide) &&
      Object.is(d[o + 5], rows[s + 5]) &&
      Object.is(d[o + 6], trim) &&
      Object.is(d[o + 7], rows[s + 7])
    )
      return;
    d[o] = rows[s];
    d[o + 1] = rows[s + 1];
    d[o + 2] = rows[s + 2];
    d[o + 3] = rows[s + 3];
    d[o + 4] = wide;
    d[o + 5] = rows[s + 5];
    d[o + 6] = trim;
    d[o + 7] = rows[s + 7];
    this.dirty = o + ROW;
  }
  close(leaves = this.count) {
    this.leaves = leaves;
    for (const [k, g] of this.geometries.entries()) g.instanceCount = k === LEAF ? leaves : this.count;
    if (!this.dirty) return;
    const pending = this.buffer.updateRanges[0]?.count ?? 0;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, Math.max(this.dirty, pending));
    this.buffer.needsUpdate = true;
    this.dirty = 0;
  }
}
