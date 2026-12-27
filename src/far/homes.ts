import * as THREE from "three";
import { bygone } from "../old/bygone";
import { farStands } from "../old/country";
import { CELL, larger, type Piece, sizeOf, TABLE, UNIT, WORDS } from "./pieces";

const MOST = 60000,
  EDGE = CELL * 0.71 + 40,
  SLACK = 0.14;
interface Fewer {
  /** Where the houses of each cell begin in the list. */ from: Uint32Array;
  ids: Uint16Array /** The railways of 1893 come later than the first houses. */;
  track: typeof bygone.track;
}
const early = new WeakMap<Piece, Fewer>();
/** Does house `k` of a piece stand in the 1890s? */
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
/** The houses of a piece that stand in the 1890s, cell by cell and largest first, as in the table. */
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
/** All simple houses are one draw. Their shapes lie in one table on the chip; a short list names those that are in view and large enough to see. */
export const homes = (renderer: THREE.WebGLRenderer, rows: number, home: THREE.BufferGeometry) => {
  const table = new THREE.DataTexture(null, TABLE * 3, rows, THREE.RGBAIntegerFormat, THREE.UnsignedShortType),
    ids = new THREE.InstancedBufferAttribute(new Uint32Array(MOST), 1).setUsage(THREE.DynamicDrawUsage),
    shape = new THREE.InstancedBufferGeometry(),
    ball = new THREE.Sphere(),
    frustum = new THREE.Frustum(),
    matrix = new THREE.Matrix4();
  table.source.dataReady = false;
  table.needsUpdate = true;
  renderer.initTexture(table);
  for (const name of ["position", "normal"]) shape.setAttribute(name, home.attributes[name]);
  shape.setIndex(home.index);
  shape.setAttribute("id", ids);
  shape.instanceCount = 0;
  const take = (p: Piece): void => {
    if (!p.houses) return;
    const part = new THREE.DataTexture(
      p.table,
      TABLE * 3,
      p.table.length / (TABLE * 12),
      THREE.RGBAIntegerFormat,
      THREE.UnsignedShortType,
    );
    renderer.copyTextureToTexture(part, table, null, new THREE.Vector2(0, p.start));
    part.dispose();
  };
  /** Names the houses anew. The view is taken a little wider than it is, so that this need not happen at every small turn. */
  const list = (
    all: Iterable<Piece>,
    x: number,
    y: number,
    thin: number,
    camera: THREE.Camera,
    old: (x: number, y: number) => boolean,
  ): void => {
    const out = ids.array as Uint32Array;
    let n = 0;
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
        ball.radius = EDGE + 120 + near * SLACK;
        if (!frustum.intersectsSphere(ball)) continue;
        const few = old(x0 + CELL / 2, y0 + CELL / 2) ? fewer(p) : null;
        if (few) {
          for (
            let k = few.from[c];
            k < few.from[c + 1] && n < MOST && sizeOf(p.table, few.ids[k]) > near * thin * 0.5;
            k += 1
          )
            out[n++] = p.start * TABLE + few.ids[k];
          continue;
        }
        const much = Math.min(larger(p.table, from, count, near * thin), MOST - n),
          first = p.start * TABLE + from;
        for (let k = 0; k < much; k += 1) out[n + k] = first + k;
        n += much;
      }
    }
    shape.instanceCount = n;
    ids.clearUpdateRanges();
    ids.addUpdateRange(0, n);
    ids.needsUpdate = true;
  };
  return { table, shape, take, list };
};
