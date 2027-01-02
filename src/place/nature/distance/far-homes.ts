import * as THREE from "three";
import { farStands } from "../../buildings/old-town/farmland.ts";
import { bygone } from "../../buildings/old-town/old-town-state.ts";
import { CELL, larger, type Piece, sizeOf, UNIT, WORDS } from "./far-tiles.ts";

const MOST = 60000,
  HIGH = 120,
  ROOM = HIGH + 40,
  EDGE = CELL * 0.71 + 40,
  BLOCKS = 1200,
  SLACK = 0.14;
export interface Known {
  old: (x: number, y: number) => boolean;
  hid: (x: number, y: number) => boolean;
}
interface Fewer {
  from: Uint32Array;
  ids: Uint16Array;
  track: typeof bygone.track;
}
const early = new WeakMap<Piece, Fewer>();
export const stayed = ({ x, y, table: t }: Piece, k: number): boolean => {
  const o = k * WORDS;
  return (
    t[o + 4] < 100 &&
    farStands(
      x + t[o] / UNIT,
      y + t[o + 1] / UNIT,
      (t[o + 2] * t[o + 3]) / 10000,
      t[o + 5] / 50,
      Math.hypot(t[o + 2], t[o + 3]) / 200,
    )
  );
};
const fewer = (p: Piece): Fewer => {
  const had = early.get(p);
  if (had?.track === bygone.track) return had;
  const from = new Uint32Array(p.cells.length + 1),
    ids: number[] = [];
  for (let c = 0, k = 0; c < p.cells.length; c += 1) {
    for (const end = k + p.cells[c]; k < end; k += 1) if (stayed(p, k)) ids.push(k);
    from[c + 1] = ids.length;
  }
  const made = { from, ids: Uint16Array.from(ids), track: bygone.track };
  early.set(p, made);
  return made;
};
export const homes = (home: THREE.BufferGeometry) => {
  const rows = new Float32Array(MOST * 12),
    buffer = new THREE.InstancedInterleavedBuffer(rows, 12),
    shape = new THREE.InstancedBufferGeometry(),
    ball = new THREE.Sphere(),
    frustum = new THREE.Frustum(),
    matrix = new THREE.Matrix4(),
    one = new Float32Array(1),
    bits = new Uint32Array(one.buffer);
  for (const name of ["position", "normal"]) shape.setAttribute(name, home.attributes[name]);
  shape.setIndex(home.index);
  shape.setAttribute("spot", new THREE.InterleavedBufferAttribute(buffer, 4, 0));
  shape.setAttribute("walls", new THREE.InterleavedBufferAttribute(buffer, 4, 4));
  shape.setAttribute("mark", new THREE.InterleavedBufferAttribute(buffer, 4, 8));
  shape.instanceCount = 0;
  const put = (at: number, p: Piece, k: number): void => {
    const t = p.table,
      o = k * WORDS;
    rows[at] = p.x + t[o] / UNIT;
    rows[at + 1] = p.y + t[o + 1] / UNIT;
    rows[at + 2] = t[o + 2] * 0.01;
    rows[at + 3] = t[o + 3] * 0.01;
    rows[at + 4] = t[o + 4] * 0.02;
    rows[at + 5] = t[o + 5] * 0.02;
    rows[at + 6] = t[o + 6] * 0.02;
    rows[at + 7] = (t[o + 7] & 32767) * 0.02;
    rows[at + 8] = ((t[o + 8] & 255) * Math.PI) / 256;
    bits[0] = (t[o + 10] | (t[o + 11] << 16)) >>> 0;
    rows[at + 9] = one[0];
    rows[at + 10] = (t[o + 8] >> 8) & 15;
    rows[at + 11] = t[o + 7] >= 32768 ? 1 : 0;
  };
  const list = (
    all: Iterable<Piece>,
    x: number,
    y: number,
    thin: number,
    camera: THREE.Camera,
    { old, hid }: Known,
  ): void => {
    let n = 0;
    const shown = (p: Piece, k: number, near: number): boolean => {
      const o = k * WORDS,
        hx = p.x + p.table[o] / UNIT,
        hy = p.y + p.table[o + 1] / UNIT;
      if (near < BLOCKS && hid(hx, hy)) return false;
      ball.center.set(hx, 100, -hy);
      ball.radius = ROOM + Math.hypot(hx - x, hy - y) * SLACK;
      return frustum.intersectsSphere(ball);
    };
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const p of all) {
      const per = p.side / CELL;
      for (let c = 0, from = 0; c < p.cells.length; from += p.cells[c], c += 1) {
        const count = p.cells[c],
          x0 = p.a * p.side + (c % per) * CELL,
          y0 = p.b * p.side + Math.floor(c / per) * CELL;
        if (!count) continue;
        const near = Math.hypot(Math.max(x0 - x, 0, x - x0 - CELL), Math.max(y0 - y, 0, y - y0 - CELL));
        ball.center.set(x0 + CELL / 2, 100, -(y0 + CELL / 2));
        ball.radius = EDGE + HIGH + near * SLACK;
        if (!frustum.intersectsSphere(ball)) continue;
        const few = old(x0 + CELL / 2, y0 + CELL / 2) ? fewer(p) : null;
        if (few) {
          for (
            let k = few.from[c];
            k < few.from[c + 1] && n < MOST && sizeOf(p.table, few.ids[k]) > near * thin * 0.5;
            k += 1
          )
            if (shown(p, few.ids[k], near)) put(n++ * 12, p, few.ids[k]);
          continue;
        }
        const much = larger(p.table, from, count, near * thin);
        for (let k = from; k < from + much && n < MOST; k += 1) if (shown(p, k, near)) put(n++ * 12, p, k);
      }
    }
    shape.instanceCount = n;
    buffer.clearUpdateRanges();
    buffer.addUpdateRange(0, n * 12);
    buffer.needsUpdate = true;
  };
  return { shape, list };
};
