import * as THREE from "three";
import { uSeason } from "../winter/season";

export { hash, smooth } from "../core/chance.ts";
export const ROW = 8;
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
  data: Float32Array;
  count = 0;
  buffer: THREE.InstancedInterleavedBuffer;
  geometries: THREE.InstancedBufferGeometry[] = [];
  private room: number;
  constructor(
    scene: THREE.Scene,
    room: number,
    parts: [THREE.BufferGeometry, THREE.Material, THREE.Material | null][],
    how: "seen" | "shadow",
    receive: boolean,
  ) {
    this.room = room;
    this.data = new Float32Array(room * ROW);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, ROW, 1);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    for (const [shape, material, depth] of parts) {
      const g = new THREE.InstancedBufferGeometry(),
        m = new THREE.Mesh(g, material);
      m.name = "plant";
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
          g.instanceCount = this.count;
        };
        m.onAfterShadow = () => {
          g.instanceCount = 0;
        };
      } else this.geometries.push(g);
      scene.add(m);
    }
  }
  add(rows: Float32Array, k: number, wide: number, lift = 0) {
    if (this.count >= this.room) return;
    const o = this.count * ROW,
      s = k * ROW,
      d = this.data;
    d[o] = rows[s];
    d[o + 1] = rows[s + 1];
    d[o + 2] = rows[s + 2];
    d[o + 3] = rows[s + 3];
    d[o + 4] = wide;
    d[o + 5] = rows[s + 5];
    d[o + 6] = Math.floor(rows[s + 6]) + lift / 4;
    d[o + 7] = rows[s + 7];
    this.count += 1;
  }
  close() {
    for (const g of this.geometries) g.instanceCount = this.count;
    if (!this.count) return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.count * ROW);
    this.buffer.needsUpdate = true;
  }
}
